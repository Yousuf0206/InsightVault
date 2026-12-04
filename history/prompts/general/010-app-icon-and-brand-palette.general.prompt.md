---
id: 010
title: App icon and brand palette
stage: general
date: 2026-12-04
surface: agent
model: claude-opus-5-5
feature: none
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["ui", "icon", "splash", "theme", "branding"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - apps/mobile/assets/images/{icon,android-icon-foreground,android-icon-background,android-icon-monochrome,splash-icon,favicon}.png
 - apps/mobile/app.json
 - apps/mobile/src/components/{theme,Button,GradientCard,ScreenHeader}.ts(x)
 - apps/mobile/src/features/onboarding/StepHeader.tsx
 - apps/mobile/src/features/session/{Quiz,SessionHeader,SummaryReader}.tsx
 - apps/mobile/src/features/discover/PremiumPreview.tsx
 - apps/mobile/app/(onboarding)/{welcome,ready}.tsx
 - apps/mobile/app/(tabs)/today.tsx
 - apps/mobile/app/paywall.tsx
tests:
 - jest 53/53; tsc, eslint clean
 - manual web check: Today, Discover, Paywall in new palette
---

## Prompt

& 'c:\Users\user\Downloads\App icon 1024×1024@1x.png'

(Follow-up choice: "Match the icon (Recommended)" for the app's accent colors.)

## Response snapshot

Generated icon, Android adaptive foreground/background/monochrome (mark scaled to 70% to fit
the safe zone), splash mark and favicon from the 1024 source with a numpy+zlib script; set
coral #FF5A4E as adaptive and splash background, iOS icon to icon.png. Re-themed to the icon:
ink primary buttons (dark mode: coral with ink text), coral accent text #C2352A, coral hero
gradient with ink text (white on coral is only 3.1:1), lime success in dark mode. All pairs
measured at WCAG AA.

## Outcome

- Impact: Icon, splash and in-app colors now share one brand.
- Tests: all green.
- Next prompts: commit; EAS preview build to see icon/splash and native modules on device.
- Reflection: measure contrast before choosing text color on brand fills.
