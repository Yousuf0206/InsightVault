---
id: 004
title: Store screenshot shot list
stage: general
date: 2026-12-03
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["release", "store-listing", "screenshots", "T118"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - history/prompts/general/004-store-screenshot-shot-list.general.prompt.md
tests:
 - none
---

## Prompt

you want the screenshots of the app. tell me again what screens you want?

## Response snapshot

Gave an ordered shot list of 8 screens mapped to routes (Today, piece reader, Discover,
Stash, Progress, onboarding goals, paywall, settings/notifications), plus capture specs
for App Store (6.9" 1320x2868) and Play (1080x1920+), and capture tips (seeded content,
clean status bar, no debug overlays).

## Outcome

- Impact: Guidance only; no code changed.
- Tests: none
- Files: PHR only
- Next prompts: user captures screenshots; then frame/caption them for store listing.
- Reflection: earlier shot list was not recorded in history; derived from app routes.
