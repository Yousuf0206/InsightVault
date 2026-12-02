---
id: 009
title: Implement Phase 4 onboarding
stage: green
date: 2026-11-25
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: /sp.implement (yes, start phase 4)
labels: ["implement","us1","onboarding","expo-router","offline","analytics"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - packages/shared/src/session.ts (+ tests/session.test.ts): planSession, creditedMinutes
 - supabase/migrations/0009_onboarding.sql (update_timezone RPC); packages/shared/src/db-types.ts regenerated
 - apps/mobile/src/features/onboarding/{state,store,sync,analytics,OptionCard}.ts(x)
 - apps/mobile/src/features/session/{IdeaCards,Quiz,SummaryReader}.tsx (T058, T059 pulled forward)
 - apps/mobile/src/starter-content/{index.ts,pieces.json}; apps/mobile/scripts/export-starter-content.sql
 - apps/mobile/src/services/notifications.ts; apps/mobile/src/components/{Screen.tsx,index.ts}
 - apps/mobile/app/(onboarding)/{_layout,welcome,goals,time,format,ready,session,complete}.tsx
 - apps/mobile/app/{_layout,index,paywall}.tsx
 - apps/mobile/tests/{onboarding-state.test.ts,goals-screen.test.tsx}
 - apps/mobile/package.json (expo-notifications)
 - e2e/onboarding.yaml
 - specs/001-insightvault-mvp/tasks.md (T041–T049, T051, T052, T058, T059 done; T040, T050 open; later migrations renumbered 0010–0012)
tests:
 - mobile jest 11/11 (reducer, resume, goal limits via the rendered screen); shared vitest 27/27
 - CI scripts all exit 0; supabase test db 68/68; expo export android passes
 - Web E2E in Chrome: welcome → goals (max 4) → reload resumes → 10 min + Health & Energy gives a Cards fallback with message → card position survives reload → quiz feedback and explanations → completion (Day 1, 1 insight) → Today tabs; profile, goals, time zone and first-session time synced to Supabase; paywall and tabs guarded on a fresh install
---

## Prompt

yes, start phase 4

## Response snapshot

Built US1 onboarding. A persisted reducer store resumes at the saved step and reading position. Expo Router Stack.Protected guards keep onboarding before the tabs and block the paywall until the first session is done. The first session uses one bundled starter piece per goal and works offline, sized by the shared planSession rule. The session components (swipeable idea cards, a quiz with feedback, a summary reader) are reusable for Phase 5. The completion screen comes before the notification prompt. Anonymous profile, goals and time-zone sync is idempotent and retried on foreground. update_timezone RPC added, and the onboarding analytics events are wired.

## Outcome

- ✅ Impact: US1 checkpoint met on web. Native and offline-device behaviour is not verified (no emulator).
- 🧪 Tests: see above.
- 📁 Files: see above.
- 🔁 Next prompts: run T040 Maestro and the T050 permission prompt on a device/emulator. Set the bundle ids. Replace the placeholder logo. Then Phase 5 (US2 Today session).
- 🧠 Reflection: RNTL 14 has async render and fireEvent. jest needs an in-memory localStorage mock for expo-sqlite.

## Evaluation notes (flywheel)

- Failure modes observed: no Android SDK, emulator, Java or Maestro on this machine.
- Graders run and results (PASS/FAIL): all PASS.
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): set up an Android emulator or EAS development build for device checks.
