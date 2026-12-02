---
id: 016
title: Attempt remaining launch tasks
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["performance", "sentry", "launch", "status"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - apps/mobile/src/services/sentry.ts
 - apps/mobile/app/_layout.tsx
 - apps/mobile/app/(tabs)/today.tsx
 - docs/performance-log.md
 - specs/001-insightvault-mvp/tasks.md
tests:
 - apps/mobile: tsc --noEmit (pass), expo lint (0 errors), jest 48/48 (pass; goals-screen flaked once under load, passed on rerun)
---

## Prompt

complete all the left work

## Response snapshot

Reinstalled workspace deps (mobile node_modules were missing). Added the only remaining code-side piece: Sentry navigation tracing registered with the Expo Router container (app start measurement on the first screen transaction) and TimeToFullDisplay on Today, plus docs/performance-log.md describing how to read the numbers and a device results table. All 13 remaining tasks still need people, devices, store consoles, legal counsel or editorial work; none were marked done.

## Outcome

- ✅ Impact: T112 now measurable; cold-start and Today load targets can be checked in Sentry.
- 🧪 Tests: typecheck, lint, jest all pass.
- 📁 Files: 5 (3 code, 2 docs).
- 🔁 Next prompts: draft privacy policy/terms once legal entity, contact and jurisdiction are given; run device passes.
- 🧠 Reflection: the remaining backlog is operational, not code.

## Evaluation notes (flywheel)

- Failure modes observed: hoisted pnpm layout means deps live in root node_modules; one flaky jest timeout under full-suite load.
- Graders run and results (PASS/FAIL): PASS
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): raise jest timeout for goals-screen test if the flake recurs.
