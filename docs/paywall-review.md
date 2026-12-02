# Paywall review against Principle IV (T096)

Screen: `apps/mobile/app/paywall.tsx`. Copy rules: `apps/mobile/src/features/purchases/plans.ts`,
tested in `apps/mobile/tests/paywall-plans.test.ts`.

The code has been reviewed. A person still needs to sign off after checking the screen on both
stores with sandbox prices (see the sign-off table).

| Rule (constitution IV / FR) | How the paywall meets it | Status |
| --- | --- | --- |
| Price, trial length and renewal terms shown **before** purchase, in the user's currency (FR-038) | Each plan card shows the store's localized `priceString`, the trial label, the first-charge date and a renewal sentence. The CTA names the action ("Start free trial" / "Subscribe for $9.99 per month") | Pass (code) |
| Reminder before a trial converts (FR-039) | Push at 48h and 24h (send-notifications), plus the in-app banner on Today (`TrialBanner`). The trial card tells the user they will be reminded | Pass (code + tests) |
| Cancelling explained in one tap from Settings (FR-040) | Settings → Subscription → "Manage subscription" opens RevenueCat's `managementURL` or the store page | Pass (code) |
| "Restore purchases" always available (FR-040) | On the paywall footer and in Settings → Subscription | Pass (code) |
| No countdown timers (FR-042) | No timers or time-limited wording. A test checks the copy for urgency words | Pass |
| No pre-selected upsell (FR-042) | No plan is selected until the user taps one; the CTA is disabled until then | Pass |
| No "second offer" pop-ups (FR-042) | Cancelling the store sheet or tapping "Not now" just returns; nothing else is shown | Pass |
| Store billing only (FR-037) | RevenueCat with App Store and Play billing; no web checkout (web shows "available in the apps") | Pass |
| Free tier genuinely useful | The paywall says what stays free; Today, quizzes, streaks and free pieces never hit it | Pass |
| No paywall before first value (Principle I, FR-003) | Route guard `Stack.Protected guard={firstSessionDone}` | Pass (T051) |
| App Review: terms and privacy links | Shown when `EXPO_PUBLIC_TERMS_URL` / `EXPO_PUBLIC_PRIVACY_URL` are set. **Set them before submission** | Pending config |

## Sign-off

| Date | Reviewer | Platform / build | Decision | Notes |
| --- | --- | --- | --- | --- |
| | | | | |
