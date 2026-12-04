---
id: 011
title: How app updates work
stage: general
date: 2026-12-04
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["eas", "updates", "distribution"]
links:
  spec: null
  ticket: null
  adr: null
  pr: null
files:
 - none
tests:
 - none
---

## Prompt

i have already installed the app. now how will the updates work. or I need to download the app again?

## Response snapshot

Without expo-updates, every change needs a new APK installed over the old one (data kept).
This build adds native modules, so it must be reinstalled anyway. Offered to add expo-updates
(OTA via `eas update` for JS/asset changes; native changes still need a build), which needs
one more build to take effect.

## Outcome

- Impact: explained update path; awaiting choice on expo-updates.
- Tests: none.
- Next prompts: set up expo-updates or keep APK-only updates.
- Reflection: none.
