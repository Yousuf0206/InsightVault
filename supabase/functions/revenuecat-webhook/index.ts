// T097: revenuecat-webhook. RevenueCat → entitlements (FR-041). Purchase, renewal, cancel,
// refund, billing issue, expiration and transfer are applied by apply_revenuecat_event (0016),
// which is idempotent and ignores out-of-order events. Trial reminders (T098) are derived from
// entitlements.trial_ends_at by send-notifications, so nothing else is scheduled here.
//
// RevenueCat dashboard → Integrations → Webhooks: URL .../functions/v1/revenuecat-webhook,
// Authorization header = "Bearer <REVENUECAT_WEBHOOK_AUTH>". Deploy with --no-verify-jwt
// (RevenueCat does not send a Supabase JWT; the shared secret is checked here instead).
import { json } from '../_shared/http.ts';
import { capture } from '../_shared/posthog.ts';

function safeEqual(a: string, b: string): boolean {
  const ea = new TextEncoder().encode(a);
  const eb = new TextEncoder().encode(b);
  if (ea.length !== eb.length) return false;
  let diff = 0;
  for (let i = 0; i < ea.length; i++) diff |= ea[i] ^ eb[i];
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const secret = Deno.env.get('REVENUECAT_WEBHOOK_AUTH');
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!secret || !url || !serviceKey) {
    console.error('[revenuecat-webhook] REVENUECAT_WEBHOOK_AUTH / SUPABASE_* not set');
    return json({ error: 'Not configured' }, 500);
  }
  const auth = req.headers.get('Authorization') ?? '';
  if (!safeEqual(auth, `Bearer ${secret}`) && !safeEqual(auth, secret)) {
    return json({ error: 'Not allowed' }, 401);
  }

  const body = (await req.json().catch(() => null)) as { event?: Record<string, unknown> } | null;
  const event = body?.event;
  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string') {
    return json({ error: 'Invalid event' }, 400);
  }

  const res = await fetch(`${url}/rest/v1/rpc/apply_revenuecat_event`, {
    method: 'POST',
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_event: event }),
  });
  if (!res.ok) {
    // Non-2xx makes RevenueCat retry with backoff, which is what we want for a server error.
    console.error('[revenuecat-webhook]', event.type, res.status, await res.text());
    return json({ error: 'Could not apply event' }, 500);
  }
  const result = (await res.json()) as { outcome: string; user_id: string | null };
  if (result.outcome === 'unknown_user') {
    console.warn('[revenuecat-webhook] event for an unknown user', event.id, event.type);
  }

  // T102: the app fires paywall_viewed, trial_started and subscription_started at purchase time;
  // conversions and cancellations happen in the store, so they are reported from here.
  if (result.user_id) {
    const plan = /year|annual/i.test(String(event.product_id ?? '')) ? 'yearly' : 'monthly';
    if (event.type === 'RENEWAL' && event.is_trial_conversion === true) {
      await capture([
        {
          event: 'subscription_started',
          user_id: result.user_id,
          properties: { plan, from_trial: true },
        },
      ]);
    } else if (event.type === 'CANCELLATION' && result.outcome !== 'duplicate') {
      await capture([
        {
          event: 'subscription_cancelled',
          user_id: result.user_id,
          properties: {
            plan,
            reason: event.cancel_reason ?? null,
            refund: result.outcome === 'refunded',
            during_trial: String(event.period_type ?? '').toUpperCase() === 'TRIAL',
          },
        },
      ]);
    }
  }
  return json({ ok: true, outcome: result.outcome });
});
