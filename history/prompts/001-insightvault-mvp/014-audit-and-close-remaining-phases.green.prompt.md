---
id: 014
title: Audit and close remaining phases
stage: green
date: 2026-11-26
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: how many phases left? complete all
labels: ["implement","audit","us8","us9","us10","us11","polish","verification"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/001-insightvault-mvp/tasks.md (26 tasks marked done after verification: T040 T050 T065 T087–T092 T094 T095 T097–T110 except T096, T115)
tests:
 - pnpm typecheck: clean (admin, mobile, shared)
 - pnpm lint: clean
 - pnpm test: shared 27/27, admin 16/16, mobile 48/48
 - supabase db reset (migrations 0001–0017 applied) then pgTAP via psql: 270/270 across 11 files (`supabase test db` fails on this machine: Docker cannot mount D:\ — "mkdir /run/desktop/mnt/host/d: file exists")
 - deno 2.5.6 (npx) test supabase/functions/send-notifications/test.ts: 14/14
 - deno check supabase/functions/*/index.ts: all 6 functions type-check
 - NOT run: Maestro flows e2e/onboarding.yaml and e2e/today.yaml (no Maestro or device)
---

## Prompt

how many phases left? complete all

## Response snapshot

tasks.md showed Phases 10–14 open, plus stragglers in Phases 4, 5 and 9. The code for all of them already existed from an earlier session but the checkboxes were never updated. I verified it rather than rewriting it: typecheck, lint, all JS tests, a fresh DB reset with all 17 migrations, 270/270 pgTAP assertions, 14/14 Deno tests for send-notifications, and a Deno type-check of every Edge Function. I then marked 26 verified tasks done (109/122 done).

13 tasks remain and none can be finished in code. They need devices, store consoles, legal counsel, editorial work or a product owner: T086 device tests, T093 store products, T096 paywall sign-off, T111 on-device accessibility, T112 performance on device, T113 PostHog dashboards, T114 privacy policy/terms, T116 legal review, T117 launch library (80+ reviewed pieces), T118 store listings and screenshots, T119 trademark check, T120 closed beta, T121 constitution review and submission.

## Outcome

- Impact: tasks.md now matches the code; every code-completable phase is closed.
- Tests: all suites above pass; Maestro flows authored but not executed.
- Files: specs/001-insightvault-mvp/tasks.md
- Next prompts: run Maestro flows on a dev build; add `deno check` + `deno test` for supabase/functions to CI.
- Reflection: earlier work was ahead of the task tracker. Check the code before assuming open checkboxes mean missing work.

## Evaluation notes (flywheel)

- Failure modes observed: `supabase test db` Docker mount failure on D:\; worked around with psql. Deno is available via `npx deno`.
- Graders run and results (PASS/FAIL): PASS
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): add Deno checks to .github/workflows/ci.yml.
