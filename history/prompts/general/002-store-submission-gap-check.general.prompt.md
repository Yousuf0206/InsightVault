---
id: 002
title: Store submission gap check
stage: general
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["release", "app-store", "google-play", "eas"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/002-store-submission-gap-check.general.prompt.md
tests:
 - none
---

## Prompt

Now what is left to upload as an app?

## Response snapshot

Reviewed tasks.md (open: T086, T093, T096, T111-T114, T116-T121), app.json/eas.json and assets.
Found config blockers: no ios.bundleIdentifier / android.package, no EAS projectId/owner,
empty submit profile, icon and splash still Expo template art. Plus legal placeholders in
privacy policy, unhosted policy URLs, store products, screenshots, device/perf/a11y passes,
launch library, beta, and store privacy labels. Gave ordered checklist.

## Outcome

- Impact: Read-only assessment; no code changed.
- Tests: none
- Files: PHR only
- Next prompts: set bundle IDs and EAS project, then first production build
- Reflection: config-level blockers come before content/legal work.
