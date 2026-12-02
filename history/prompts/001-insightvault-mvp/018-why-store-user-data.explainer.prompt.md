---
id: 018
title: Why the app stores user data
stage: explainer
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["privacy", "data-minimisation", "security"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - none
tests:
 - none
---

## Prompt

why the app stores data of the user? is it necessary? because although I am developing the app, the problem is it will collect data and stores in the third party database, which will make the a problem if anything happened

## Response snapshot

Explained which stored data is required by features (server-picked daily session, cross-device sync, subscription verification, server-sent reminders), which is optional (email only on sign-in, analytics, crash reports, collection names), that Supabase is the developer's own project acting as a processor, what a breach would expose (low-sensitivity: random IDs, goals, reading history, emails of signed-in users; no cards, location or contacts), and options to reduce risk: analytics opt-in or removal, retention cleanup of stale anonymous accounts, provider DPAs/region, key hygiene, or a local-first redesign with its trade-offs. Asked which to implement.

## Outcome

- ✅ Impact: owner can decide on data minimisation changes.
- 🧪 Tests: none
- 📁 Files: none
- 🔁 Next prompts: implement chosen minimisation options.
- 🧠 Reflection: none

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): n/a
