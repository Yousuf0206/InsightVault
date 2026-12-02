// Server-side PostHog capture for events the app can't see (FR-051): subscription changes from
// RevenueCat, notifications sent. distinct_id is the Supabase user id, the same pseudonymous id
// the app identifies with (FR-052). Returns false (and logs) instead of throwing.
export interface ServerEvent {
  event: string;
  user_id: string;
  properties: Record<string, unknown>;
}

/**
 * Users who turned analytics off in Settings → Privacy (migrations/0018_privacy.sql).
 * Returns null if the lookup fails: callers then send nothing (privacy over completeness).
 */
async function optedOut(userIds: string[]): Promise<Set<string> | null> {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/analytics_opted_out`, {
      method: 'POST',
      headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_user_ids: userIds }),
    });
    if (!res.ok) return null;
    return new Set((await res.json()) as string[]);
  } catch {
    return null;
  }
}

/** Drops events for opted-out users. Null when the opt-out list can't be read. */
export async function filterOptedOut(events: ServerEvent[]): Promise<ServerEvent[] | null> {
  const ids = [...new Set(events.map((e) => e.user_id))];
  const out = await optedOut(ids);
  if (!out) return null;
  return events.filter((e) => !out.has(e.user_id));
}

export async function capture(all: ServerEvent[]): Promise<boolean> {
  if (all.length === 0) return true;
  const apiKey = Deno.env.get('POSTHOG_API_KEY');
  const host = (Deno.env.get('POSTHOG_HOST') ?? 'https://us.i.posthog.com').replace(/\/$/, '');
  if (!apiKey) {
    console.warn('[posthog] POSTHOG_API_KEY not set; events not sent');
    return false;
  }
  const events = await filterOptedOut(all);
  if (!events) {
    console.error('[posthog] could not read analytics opt-outs; events not sent');
    return false;
  }
  if (events.length === 0) return true;
  try {
    const res = await fetch(`${host}/batch/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        batch: events.map((e) => ({
          event: e.event,
          distinct_id: e.user_id,
          properties: { ...e.properties, user_id: e.user_id, source: 'server' },
        })),
      }),
    });
    if (!res.ok) console.error('[posthog] batch rejected', res.status);
    return res.ok;
  } catch (e) {
    console.error('[posthog] request failed', e instanceof Error ? e.message : e);
    return false;
  }
}
