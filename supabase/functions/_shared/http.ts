// Shared HTTP helpers for Edge Functions (Deno). No npm dependencies: functions call PostgREST
// RPC endpoints directly with the caller's JWT, which keeps worker cold starts small.

export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** Maps Postgres error codes raised by our SQL functions to HTTP statuses. */
export function statusForPgCode(code: string | undefined): number {
  switch (code) {
    case '42501':
      return 403; // not allowed / not signed in
    case 'P0002':
      return 404; // not found
    case '55000':
      return 409; // wrong state (e.g. onboarding not finished)
    case '22023':
    case '22P02':
      return 400; // invalid input
    default:
      return 500;
  }
}

/**
 * Calls a Postgres function through PostgREST as the calling user, so RLS and auth.uid()
 * apply, and turns the result into an HTTP response.
 */
export async function rpcResponse(
  req: Request,
  fn: string,
  args: Record<string, unknown> = {},
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authorization = req.headers.get('Authorization');
  if (!authorization?.startsWith('Bearer ')) return json({ error: 'Sign-in required' }, 401);

  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  if (!url || !key) {
    console.error('SUPABASE_URL / SUPABASE_ANON_KEY are not set');
    return json({ error: 'Something went wrong' }, 500);
  }

  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: authorization, 'Content-Type': 'application/json' },
    body: JSON.stringify(args),
  });
  const body = await res.json().catch(() => null);

  if (!res.ok) {
    const error = (body ?? {}) as { code?: string; message?: string };
    const status = res.status === 401 ? 401 : statusForPgCode(error.code);
    if (status === 500) console.error(`[${fn}]`, res.status, error);
    return json(
      {
        error:
          status === 500
            ? 'Something went wrong'
            : status === 401 || status === 403
              ? 'Sign-in required'
              : (error.message ?? 'Request failed'),
        code: error.code,
      },
      status,
    );
  }
  return json(body);
}
