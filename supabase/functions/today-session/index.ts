// T055: today-session. Creates or returns the caller's session for today.
// The server derives "today" from the stored profiles.timezone (FR-011) and applies the
// recommendation + session-sizing rules in SQL (get_today_session, 0010_recommendation.sql).
//
// POST {} → { session_id, local_date, session_type, fallback_reason, resume_position,
//             started_at, completed_at, piece }
import { rpcResponse } from '../_shared/http.ts';

Deno.serve((req) => rpcResponse(req, 'get_today_session'));
