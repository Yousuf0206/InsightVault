// T091: delete-account (FR-036, US8 scenario 3). Deletes the caller's auth user; every personal
// row cascades from auth.users (profiles → goals, sessions, views, answers, saves, collections,
// streaks, devices, prefs, notification log; entitlements; merge tokens). Also removes the
// RevenueCat customer when REVENUECAT_SECRET_KEY is set.
//
// Deleting the account does NOT cancel a store subscription, so the response says how to cancel.
//
// POST {} with the user's JWT → { deleted: true, subscription: { active, store, manage_url } }
import { corsHeaders, json } from '../_shared/http.ts';

const MANAGE_URLS = {
  app_store: 'https://apps.apple.com/account/subscriptions',
  play_store: 'https://play.google.com/store/account/subscriptions',
} as const;

interface Entitlement {
  is_premium: boolean;
  expires_at: string | null;
  store: 'app_store' | 'play_store' | null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign-in required' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  if (!url || !serviceKey || !anonKey) {
    console.error('[delete-account] SUPABASE_URL / service role / anon key not set');
    return json({ error: 'Something went wrong' }, 500);
  }

  // Who is calling? Verified by the Auth server, not by decoding the JWT ourselves.
  const userRes = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: authorization },
  });
  if (!userRes.ok) return json({ error: 'Sign-in required' }, 401);
  const user = (await userRes.json()) as { id?: string };
  if (!user.id) return json({ error: 'Sign-in required' }, 401);

  const service = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}` };

  // Read the entitlement first: it's deleted with the user, and the guidance depends on it.
  let entitlement: Entitlement | null = null;
  const entRes = await fetch(
    `${url}/rest/v1/entitlements?user_id=eq.${user.id}&select=is_premium,expires_at,store`,
    { headers: service },
  );
  if (entRes.ok) entitlement = ((await entRes.json()) as Entitlement[])[0] ?? null;

  const delRes = await fetch(`${url}/auth/v1/admin/users/${user.id}`, {
    method: 'DELETE',
    headers: service,
  });
  if (!delRes.ok) {
    const detail = await delRes.text();
    console.error('[delete-account] delete failed', delRes.status, detail);
    // A foreign key outside the personal tables (e.g. a CMS review written by an editor).
    if (/foreign key|violates/i.test(detail)) {
      return json(
        {
          error: 'This account is also a CMS editor account. Please contact support to delete it.',
        },
        409,
      );
    }
    return json({ error: 'We couldn’t delete your account. Please try again.' }, 500);
  }

  const rcKey = Deno.env.get('REVENUECAT_SECRET_KEY');
  if (rcKey) {
    const rc = await fetch(
      `https://api.revenuecat.com/v1/subscribers/${encodeURIComponent(user.id)}`,
      { method: 'DELETE', headers: { Authorization: `Bearer ${rcKey}` } },
    ).catch((e) => {
      console.error('[delete-account] RevenueCat request failed', e);
      return null;
    });
    if (rc && !rc.ok && rc.status !== 404) {
      console.error('[delete-account] RevenueCat delete failed', rc.status);
    }
  }

  const active =
    !!entitlement?.is_premium &&
    (!entitlement.expires_at || new Date(entitlement.expires_at).getTime() > Date.now());
  return json({
    deleted: true,
    subscription: {
      active,
      store: entitlement?.store ?? null,
      manage_url: entitlement?.store ? MANAGE_URLS[entitlement.store] : null,
    },
  });
});
