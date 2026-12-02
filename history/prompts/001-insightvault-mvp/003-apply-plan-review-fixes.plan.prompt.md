---
id: 003
title: Apply plan review fixes
stage: plan
date: 2026-11-19
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: user
command: edit plan.md
labels: ["plan","fixes","constitution-check"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - specs/001-insightvault-mvp/plan.md
tests:
 - none
---

## Prompt

Ok, first initialize all the fixes step by step and then I will give you sp.tasks

## Response snapshot

Applied the 7 review fixes to plan.md:
(7) source tree rooted at the repo root, not an extra insightvault/ folder;
(1) Notification priority section — trial > streak-at-risk > daily, with one slot reserved on trial-reminder days;
(2) server derives local date for get_today_session/complete_session; offline replay accepts client time only within 72h of start, not in the future; new research row;
(3) get_stash security-definer RPC returns unpublished saved items as title/source/available=false; downloads removed on sync;
(4) every piece needs a second-editor substance review; AI-assisted adds accuracy/originality checks; edits clear the review; added scheduled status + publish_at (FR-015);
(5) push_devices table replaces notification_prefs.push_token;
(6) Session sizing section (proposed): 5 min = cards mode, 10 min = full with est_minutes ≤ 11 and fallback to cards, 15 min = full; open question for 5-min listeners.
Plan is 300 lines.

## Outcome

- ✅ Impact: plan consistent with spec edge cases and constitution II/IV/V
- 🧪 Tests: none (planning)
- 📁 Files: specs/001-insightvault-mvp/plan.md
- 🔁 Next prompts: user to confirm Session sizing; /sp.tasks
- 🧠 Reflection: Fix 4 is stricter than FR-013 (which only covers AI-assisted); spec could be amended to match

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): n/a
- Next experiment (smallest change to try): n/a
