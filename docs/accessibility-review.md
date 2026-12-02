# Accessibility pass (T111, FR-054)

## Static review: done 2026-11-26

| Check | Result |
| --- | --- |
| Font scaling | All text goes through `AppText` (`maxFontSizeMultiplier = 2`); `allowFontScaling={false}` is used nowhere; layouts use `minHeight`, not fixed heights, for text containers |
| Touch targets | `Button`, `SettingsRow` and text fields use `MIN_TOUCH_TARGET` (48) |
| Roles and labels | Every `Pressable` has a role and label. Switches, plan options (`radio` + `checked`), quiz options (`radio`), the audio controls and the logo image are labelled. Decorative chevrons are hidden from screen readers |
| Live updates | Errors, save confirmations, download progress and the reminder time use `accessibilityLiveRegion="polite"` or `alert` |
| Gestures | Idea cards can be swiped, and have Previous / Next buttons |
| Contrast | Theme pairs documented in `src/components/theme.ts` (≥ 4.5:1 body text, ≥ 3:1 UI) in light and dark. The danger button (white on `#B3261E`, dark text on `#FF8A80`) passes AA |
| Fix made in this pass | Paywall plan cards reported `selected`; they now report `checked` (radio semantics) |

## On-device pass: still to do

Run with VoiceOver (iPhone) and TalkBack (Android), and at the largest system text size:

- [ ] Onboarding → first session → completion, by screen reader only
- [ ] Today, Discover search, Stash collections, Progress
- [ ] Paywall: price and terms are read before the purchase button
- [ ] Settings: account sign-in (email code field), notifications switches and time stepper, downloads
- [ ] Audio player: play/pause, ±15 s, speed, lock-screen controls
- [ ] Largest text size: no clipped or overlapping text on any screen above

| Date | Device / OS | Screen reader | Result | Issues |
| --- | --- | --- | --- | --- |
| | | | | |
