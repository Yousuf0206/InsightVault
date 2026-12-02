---
id: 004
title: Save and align MVP tasks
stage: tasks
date: 2026-11-20
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: user
command: save provided tasks file
labels: ["tasks","alignment","plan-revision"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/001-insightvault-mvp/tasks.md
tests:
 - none
---

## Prompt

c:\Users\user\Downloads\sp.tasks.md

## Response snapshot

Copied the user-provided tasks verbatim to specs/001-insightvault-mvp/tasks.md, then aligned them with the 2026-11-19 plan revision while keeping task IDs:
- Prerequisites: corrected "Phase 10 (Subscriptions)" to Phase 11; listed which Clarifications gate which phase (1 → Stash and Subscriptions; 2 → Subscriptions; 5 → Progress); Session sizing confirmation gates Phase 5.
- T014/T015/T016/T018: added scheduled/publish_at/review fields, daily_sessions.mode/completed_offline, push_devices.
- T028/T033/T034/T035: review for all pieces, scheduled status, pg_cron publishing with re-validation.
- T053/T054/T055/T061 plus new T057a: session sizing and cards mode; server-derived local dates.
- T070: get_stash RPC. T072–T076: clock/offline streak tests, 72h rule, minutes by mode.
- T085: 5-min listening. T105: downloads removed via get_stash. T106/T108/T109: push_devices, notification priority, reserved trial slot.
122 tasks, 280 lines.

## Outcome

- ✅ Impact: tasks consistent with revised plan
- 🧪 Tests: none (planning)
- 📁 Files: specs/001-insightvault-mvp/tasks.md
- 🔁 Next prompts: answer gating Clarifications; confirm Session sizing; /sp.analyze; /sp.implement Phase 1
- 🧠 Reflection: the tasks file predated the plan revision, so it needed alignment before use

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
