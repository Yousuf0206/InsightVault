---
id: 011
title: Verify Today edge functions and browser
stage: red
date: 2026-11-26
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: restart docker, test edge functions and Today in the browser
labels: ["verification","edge-functions","browser-e2e","us2","bugfix"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/functions/_shared/http.ts (401/403 return "Sign-in required" instead of the raw Postgres message)
 - apps/mobile/src/features/session/IdeaCards.tsx (ignore cards passed during an animated scroll; latest-callback ref; stable viewability handler)
 - apps/mobile/src/features/today/store.ts (a refresh keeps an unsaved local reading position)
 - apps/mobile/app/piece/[id].tsx (loads the Today session when opened directly; spinner while loading)
tests:
 - supabase test db 98/98 after the Docker restart (the host-mount error is gone)
 - Edge Functions over HTTP: 401 without auth, 405 for GET, 400 for a bad id or time, 409 before onboarding, local date from the stored time zone, Cards for a 5-minute user, completion idempotent
 - Browser: onboarding → Day-1 session filed → Today shows Done; simulated next day → new piece with the honest Cards fallback; 2 quick Nexts → card 3, a single save, Resume, resumed at card 3; reload mid-session reopens card 3; completion shows a 2-day streak, 2 insights, 5 min
---

## Prompt

I want you to restart the docker and test the edge functions and today in the browser. Then go for phase 6

(follow-ups: "is it ok to go for phase 6? or run the chrome first?" → recommended the Chrome check first but said skipping was acceptable; "ok then go for phase 6")

## Response snapshot

Restarted Docker Desktop. That fixed the D:\ mount error, so `supabase test db` and the Edge runtime both work. Tested the two Edge Functions over HTTP. Ran Today in the browser and found two bugs:
1. Quick Next taps lost the reading position. The card list's viewability callback reported cards it was only scrolling past, and a Today refresh overwrote a pending local save with the server's older copy.
2. Reloading the session screen said "isn't available", because only the Today tab loaded the store.

Fixed both. Verification was held up for a while by tooling problems:
- The leftover Expo server had been started with `CI=1`, which disables Metro's file watcher, so it kept serving the old code.
- A Metro server restarted from this shell had no Supabase env vars. There is no `.env`, so the local URL and publishable key are now passed inline.

Once those were sorted, the fixes were confirmed in the browser during Phase 6.

## Outcome

- ✅ Impact: Today works end to end in the browser against the real Edge Functions; two user-facing bugs fixed.
- 🧪 Tests: see above.
- 📁 Files: see above.
- 🔁 Next prompts: Phase 6 (PHR 012).
- 🧠 Reflection: never start Metro with CI=1 when testing edits; check that the bundle contains the change before trusting a browser result.

## Evaluation notes (flywheel)

- Failure modes observed: Docker Desktop restarted itself again a few minutes after the restart (other infra-* containers came back; infra-api-1 was unhealthy). The Edge runtime log stream dropped once (about 2 GB RAM for Docker). The Chrome extension lost the tab several times while the 13 MB dev bundle loaded.
- Graders run and results (PASS/FAIL): PASS after the fixes.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): add `apps/mobile/.env` locally (user action) so Metro restarts pick up the Supabase config.
