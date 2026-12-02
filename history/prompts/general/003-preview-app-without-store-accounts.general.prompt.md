---
id: 003
title: Preview app without store accounts
stage: general
date: 2026-12-03
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["release", "eas", "preview-build", "supabase"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/003-preview-app-without-store-accounts.general.prompt.md
tests:
 - none
---

## Prompt

ok, now tell me step by step and I will work on them. The app accounts are not been created yet so many things will be haulted for instance. What we need is the app itself can be seen initially through any medium

## Response snapshot

Recommended a path that needs no Apple/Google store accounts: free Supabase cloud project
(link, db push, seed, deploy functions), free Expo account, set android.package /
ios.bundleIdentifier, EAS env vars, `eas build -p android --profile preview` producing an
installable APK shared by link/QR. iPhone viewing deferred (needs paid Apple account or a Mac);
web preview noted as a rough fallback. RevenueCat and Google Sign-In left unset for preview.

## Outcome

- Impact: Read-only guidance; no code changed.
- Tests: none
- Files: PHR only
- Next prompts: set bundle IDs/package and run first preview build
- Reflection: Android APK via EAS is the cheapest shareable preview.
