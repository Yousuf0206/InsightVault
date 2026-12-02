---
id: 005
title: Apply clarified spec
stage: spec
date: 2026-11-20
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: user
command: replace spec with clarified version; align plan and tasks
labels: ["spec","clarifications","alignment"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/001-insightvault-mvp/spec.md
 - specs/001-insightvault-mvp/plan.md
 - specs/001-insightvault-mvp/tasks.md
tests:
 - none
---

## Prompt

c:\Users\user\Downloads\spec.md

## Response snapshot

Replaced spec.md with the user's clarified version (2026-11-20). It renumbers FRs (now FR-001–FR-054) and answers the blocking questions. Aligned plan.md and tasks.md where the answers differed from earlier proposals:
- 10-min sessions use pieces ≤ 10 min (was ≤ 11); session types renamed cards/summary; Cards = idea cards + quiz only; both summary sizes have the same contents; minutes = 5 or est_minutes.
- Day assignment uses the stored profile time zone (new update_timezone RPC), not a per-request device time zone.
- Offline sync after 72h now counts toward totals, not the streak (the plan had used sync time, which would have granted an unearned streak day).
- New content_reviews table and approved status; scheduled-publish failure notifies the editor; preview in Cards and Summary form.
- Streak freezes: 1 per 7 days, max 2; new hourly streak-rollover job.
- Free limits 20 saves / 1 collection; lapsed Premium blocks only new additions; create_collection RPC.
- Trial-ending reminders have no toggle; streak reminders are also suppressed after completion; notification_log is one row per notification with device_ids.
- FR references updated to the new numbering; tasks prerequisites updated (only SC-008 library size still pending, before T117).

## Outcome

- ✅ Impact: spec, plan and tasks consistent; no blocking clarifications left
- 🧪 Tests: none (planning)
- 📁 Files: spec.md, plan.md (305 lines), tasks.md (122 tasks)
- 🔁 Next prompts: /sp.analyze; /sp.implement Phase 1
- 🧠 Reflection: FR renumbering silently broke cross-references; grep for FR-/SC- after any spec revision

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
