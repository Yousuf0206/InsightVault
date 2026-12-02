// T061: complete-session. Completion time comes from the server; the counted local date from
// the stored time zone; minutes by session type (FR-027). Offline replays pass
// client_completed_at and are subject to the 72-hour rule (FR-026). Logic: complete_session().
//
// POST { session_id, client_completed_at? } → { streak, longest_streak, freezes_available,
//   insights_collected, counted_local_date, counts_for_streak, minutes_credited }
import { corsHeaders, json, rpcResponse } from '../_shared/http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  let body: { session_id?: unknown; client_completed_at?: unknown };
  try {
    body = await req.json();
  } catch {
    return json({ error: 'Expected a JSON body' }, 400);
  }
  if (typeof body.session_id !== 'string' || !UUID.test(body.session_id)) {
    return json({ error: 'session_id must be a UUID' }, 400);
  }
  const clientTime = body.client_completed_at;
  if (
    clientTime !== undefined &&
    (typeof clientTime !== 'string' || Number.isNaN(Date.parse(clientTime)))
  ) {
    return json({ error: 'client_completed_at must be an ISO timestamp' }, 400);
  }

  return rpcResponse(req, 'complete_session', {
    p_session_id: body.session_id,
    p_client_completed_at: clientTime ?? null,
  });
});
