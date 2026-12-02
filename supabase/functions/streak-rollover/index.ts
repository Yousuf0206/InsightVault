// T073: streak-rollover (scheduled, hourly). Called by pg_cron through pg_net with the service
// role key (schedule_streak_rollover in 0012_streaks.sql, once Vault holds 'project_url' and
// 'service_role_key'). It recomputes streaks for users who may have missed a day (a freeze is
// used, or the streak resets; FR-025) and sends each freeze used to PostHog as
// `streak_freeze_used` (FR-051). Events are acknowledged only after PostHog accepts them, so a
// failed send is retried on the next run.
//
// POST {} (service role only) → { users_checked, events_sent, events_pending }
import { corsHeaders, json } from '../_shared/http.ts';

interface FreezeEvent {
  user_id: string;
  local_date: string;
  freezes_remaining: number;
}

async function rpc<T>(url: string, key: string, fn: string, args: unknown = {}): Promise<T> {
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!res.ok) throw new Error(`${fn} failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

async function sendToPostHog(events: FreezeEvent[]): Promise<boolean> {
  const apiKey = Deno.env.get('POSTHOG_API_KEY');
  const host = (Deno.env.get('POSTHOG_HOST') ?? 'https://us.i.posthog.com').replace(/\/$/, '');
  if (!apiKey) {
    console.warn('[streak-rollover] POSTHOG_API_KEY not set; events stay queued');
    return false;
  }
  const res = await fetch(`${host}/batch/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      batch: events.map((e) => ({
        event: 'streak_freeze_used',
        // Same pseudonymous id the app identifies with (the Supabase user id).
        distinct_id: e.user_id,
        properties: {
          local_date: e.local_date,
          freezes_remaining: e.freezes_remaining,
          user_id: e.user_id,
          source: 'server',
        },
      })),
    }),
  });
  if (!res.ok) console.error('[streak-rollover] PostHog rejected the batch', res.status);
  return res.ok;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    console.error('[streak-rollover] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');
    return json({ error: 'Something went wrong' }, 500);
  }
  if (req.headers.get('Authorization') !== `Bearer ${serviceKey}`) {
    return json({ error: 'Not allowed' }, 403);
  }

  try {
    const usersChecked = await rpc<number>(url, serviceKey, 'run_streak_rollover');
    const events = await rpc<FreezeEvent[]>(url, serviceKey, 'pending_freeze_events', {
      p_limit: 500,
    });
    let sent = 0;
    if (events.length > 0 && (await sendToPostHog(events))) {
      sent = await rpc<number>(url, serviceKey, 'ack_freeze_events', { p_events: events });
    }
    return json({
      users_checked: usersChecked,
      events_sent: sent,
      events_pending: events.length - sent,
    });
  } catch (e) {
    console.error('[streak-rollover]', e instanceof Error ? e.message : e);
    return json({ error: 'Something went wrong' }, 500);
  }
});
