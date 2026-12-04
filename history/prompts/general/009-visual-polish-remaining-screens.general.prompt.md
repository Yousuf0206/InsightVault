---
id: 009
title: Visual polish remaining screens
stage: general
date: 2026-12-04
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["ui", "polish", "onboarding", "reader", "paywall", "settings"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - apps/mobile/app/(onboarding)/{welcome,goals,time,format,ready,complete}.tsx
 - apps/mobile/app/piece/[id].tsx
 - apps/mobile/app/paywall.tsx
 - apps/mobile/app/settings/{_layout,index,notifications,privacy}.tsx
 - apps/mobile/src/components/{IconButton,Toggle,goalIcon,theme,Screen,Button,index}.ts(x)
 - apps/mobile/src/features/onboarding/{StepHeader,GoalTile,OptionCard}.tsx
 - apps/mobile/src/features/session/{SessionHeader,SummaryReader,IdeaCards,Quiz,CompletionView,Celebration,SessionFlow}.tsx
 - apps/mobile/src/features/audio/{AudioSection,PlayerBar}.tsx
 - apps/mobile/src/features/{offline/DownloadButton,stash/LimitNotice,stash/collections/NameInput,discover/PremiumPreview,discover/Search,purchases/TrialBanner,settings/SettingsRow}.tsx
tests:
 - jest 53/53; tsc, eslint, prettier clean
 - manual web check: welcome, goals, time, settings, paywall, reader
---

## Prompt

first complete all the app then ask me for the app icon. i will give it to you.

## Response snapshot

Restyled onboarding (step progress header, goal tiles with goal colors/icons, icon option
cards, gradient Ready card, celebration on completion), reader (title header with goal tags,
numbered insights, apply card, gradient one-liner, icon back/close, round audio controls),
idea cards (progress dots, fixed page width bug from old 24px padding via SCREEN_PADDING),
quiz (lettered options, success/danger tints, feedback panel, haptics), paywall (gradient
hero, benefit list, radio plan cards; no pre-selection kept), settings (icon rows, themed
header, brand Toggle). Removed an unverified "change in Settings" subtitle. Asked user for icon.

## Outcome

- Impact: Every screen uses the new design; only icon/splash remain.
- Tests: all green.
- Files: see list (uncommitted).
- Next prompts: receive icon; generate icon/adaptive/splash assets; commit; EAS preview build.
- Reflection: check copy claims against features before writing them.
