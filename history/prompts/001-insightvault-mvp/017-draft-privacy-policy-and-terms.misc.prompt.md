---
id: 017
title: Draft privacy policy and terms
stage: misc
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["legal", "privacy", "terms", "T114"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - docs/legal/privacy-policy.md
 - docs/legal/terms-of-use.md
 - docs/privacy-and-tracking.md
 - specs/001-insightvault-mvp/tasks.md
tests:
 - none
---

## Prompt

make privacy policy and terms. my country is Pakistan, but this app is for everyone who want to learn something.

## Response snapshot

Drafted a privacy policy and terms of use in docs/legal/ from the data inventory in docs/privacy-and-tracking.md. Pakistan is the governing law; the documents cover a worldwide audience (GDPR/UK legal bases and transfers, US state privacy rights, age 13+, consumer-law carve-outs, Apple's required EULA terms, store billing, trial and cancellation, not-professional-advice disclaimer). Placeholders remain for legal name, address, contact email, city, effective date and retention periods. T114 left open pending review and publishing.

## Outcome

- ✅ Impact: T114 drafts ready for owner details and legal review.
- 🧪 Tests: none (documents only).
- 📁 Files: 2 new, 2 updated.
- 🔁 Next prompts: fill placeholders; host pages and set EXPO_PUBLIC_PRIVACY_URL / EXPO_PUBLIC_TERMS_URL.
- 🧠 Reflection: retention periods and minimum age were not in the spec; chosen defaults are marked as placeholders or stated for confirmation.

## Evaluation notes (flywheel)

- Failure modes observed: none
- Graders run and results (PASS/FAIL): n/a
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): n/a
