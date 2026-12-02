// T108: send-notifications (scheduled every 15 min by pg_cron, 0017). Daily, streak-at-risk and
// trial-ending reminders with the 2/day cap, priority and reserved trial slot decided by plan.ts.
// Each notification is logged once (log_notification, which also enforces the cap), sent to all
// of the user's active devices, and reported to PostHog as `notification_sent` once, with the
// device count (FR-049, FR-050, FR-051). Tokens Expo reports as DeviceNotRegistered are disabled.
//
// POST {} (service role only) → { users, planned, sent, skipped_by_cap, disabled_tokens }
import { corsHeaders, json } from '../_shared/http.ts';
import { capture, type ServerEvent } from '../_shared/posthog.ts';
import { planNotifications, type Candidate, type Planned } from './plan.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_BATCH = 100;

interface ExpoMessage {
  to: string;
  title: string;
  body: string;
  data: Record<string, unknown>;
  sound: 'default';
  channelId: string;
}
interface ExpoTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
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

/** Sends messages in batches; returns the tokens Expo says are no longer registered. */
async function sendToExpo(messages: ExpoMessage[]): Promise<string[]> {
  const invalid: string[] = [];
  const accessToken = Deno.env.get('EXPO_ACCESS_TOKEN');
  for (let i = 0; i < messages.length; i += EXPO_BATCH) {
    const batch = messages.slice(i, i + EXPO_BATCH);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: JSON.stringify(batch),
    });
    if (!res.ok) {
      console.error('[send-notifications] Expo push failed', res.status, await res.text());
      continue;
    }
    const { data } = (await res.json()) as { data: ExpoTicket[] };
    data.forEach((t, j) => {
      if (t.status === 'error' && t.details?.error === 'DeviceNotRegistered')
        invalid.push(batch[j]!.to);
    });
  }
  return invalid;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) {
    console.error('[send-notifications] SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are not set');
    return json({ error: 'Something went wrong' }, 500);
  }
  if (req.headers.get('Authorization') !== `Bearer ${serviceKey}`) {
    return json({ error: 'Not allowed' }, 403);
  }

  try {
    const now = new Date();
    const candidates = await rpc<Candidate[]>(url, serviceKey, 'notification_candidates', {
      p_now: now.toISOString(),
    });

    const messages: ExpoMessage[] = [];
    const events: ServerEvent[] = [];
    let planned = 0;
    let skipped = 0;

    for (const c of candidates) {
      const devices = c.devices ?? [];
      for (const n of planNotifications(c, now) as Planned[]) {
        planned++;
        const logged = await rpc<boolean>(url, serviceKey, 'log_notification', {
          p_user: c.user_id,
          p_type: n.type,
          p_local_date: c.local_date,
          p_key: n.key,
          p_device_ids: devices.map((d) => d.id),
        });
        if (!logged) {
          skipped++;
          continue;
        }
        for (const d of devices) {
          messages.push({
            to: d.token,
            title: n.title,
            body: n.body,
            data: n.data,
            sound: 'default',
            channelId: 'reminders',
          });
        }
        events.push({
          event: 'notification_sent',
          user_id: c.user_id,
          properties: { notification_type: n.type, device_count: devices.length },
        });
      }
    }

    const invalid = messages.length ? await sendToExpo(messages) : [];
    const disabled = invalid.length
      ? await rpc<number>(url, serviceKey, 'disable_push_tokens', { p_tokens: invalid })
      : 0;
    await capture(events);

    return json({
      users: candidates.length,
      planned,
      sent: events.length,
      skipped_by_cap: skipped,
      disabled_tokens: disabled,
    });
  } catch (e) {
    console.error('[send-notifications]', e instanceof Error ? e.message : e);
    return json({ error: 'Something went wrong' }, 500);
  }
});
