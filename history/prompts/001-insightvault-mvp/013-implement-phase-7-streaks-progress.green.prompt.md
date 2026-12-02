---
id: 013
title: Implement Phase 7 streaks and progress
stage: green
date: 2026-11-26
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: /sp.implement (if phase 6 is completed then start phase 7)
labels: ["implement","us5","streaks","freezes","progress","pg_cron","posthog"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0012_streaks.sql (daily_sessions.counted_local_date; streak_excused_days + time-zone trigger; streak_freeze_log; compute_streak, refresh_streak; complete_session recomputes; get_progress; run_streak_rollover, pending/ack_freeze_events; hourly pg_cron via pg_net + Vault, SQL fallback)
 - supabase/functions/streak-rollover/index.ts (service role only; rollover + PostHog batch of streak_freeze_used; ack after send)
 - supabase/tests/streaks.test.sql (40 pgTAP assertions)
 - packages/shared/src/db-types.ts (regenerated)
 - apps/mobile/src/features/progress/store.ts; apps/mobile/app/(tabs)/progress.tsx
 - specs/001-insightvault-mvp/tasks.md (T072–T076 done)
tests:
 - supabase test db 176/176 (streaks 40 new; recommendation, stash, RLS and publish tests unchanged and passing)
 - PostgREST as an anonymous user: get_progress zeros → after one session streak 1, 5 min, 1 insight, today_completed; rollover/event RPCs 403 for users; freeze log not readable
 - pg_cron job 'streak-rollover' (5 * * * *) registered; without Vault secrets it runs the SQL rollover and queues no HTTP call
 - mobile jest 22/22; typecheck and lint clean
 - NOT run: streak-rollover Edge Function under the Edge runtime (no Deno; the functions server was stopped for low memory) and the Progress tab in the browser (Expo server stopped for the same reason)
---

## Prompt

if phase 6 is completed then start phase 7

## Response snapshot

Phase 6 was complete, so I started Phase 7. The streak is now recomputed from history instead of incremented:
- **Counted days:** the local date a completion counted for, stored when it completes, and only if it meets the 72-hour rule. At most one per date.
- **Freezes:** each multiple of 7 days earns one, up to 2 held. A missed day uses a freeze, otherwise the streak resets. Today is never missed until it ends.
- **Time zones:** local days skipped when the stored time zone jumps east are excused. A day counted "tomorrow" after moving west still counts.
- **Why recompute:** offline syncs arriving out of order, retries and the hourly job all give the same answer. The old incremental code ignored a valid offline completion for an earlier day.

Also added:
- `get_progress` and the Progress tab.
- An hourly pg_cron job. It calls the `streak-rollover` Edge Function when Vault has the project URL and service key, and otherwise runs the rollover in SQL.
- The Edge Function sends `streak_freeze_used` to PostHog and acknowledges events only after PostHog accepts them.

## Outcome

- ✅ Impact: US5 logic is complete and tested in SQL; the Progress UI is built.
- 🧪 Tests: see above.
- 📁 Files: see above.
- 🔁 Next prompts: restart the Edge runtime and Expo when memory allows, curl streak-rollover with the service key, and check the Progress tab in the browser. For deployment, add the Vault secrets 'project_url' and 'service_role_key' and the POSTHOG_API_KEY/POSTHOG_HOST function secrets. Then Phase 8 (Discover).
- 🧠 Reflection: deriving the streak from stored counted dates removes a whole class of ordering bugs.

## Evaluation notes (flywheel)

- Failure modes observed: background servers were reaped under memory pressure. There is no Deno binary, so the Edge Function couldn't be type-checked locally.
- Graders run and results (PASS/FAIL): all run graders PASS; two runtime checks were deferred (listed above).
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): add `deno check supabase/functions/**/*.ts` to CI.
