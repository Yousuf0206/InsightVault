# Subscription sandbox test plan (T101)

Run on a development or preview build with sandbox accounts: an App Store sandbox tester, and a
Google Play license tester. Sandbox renewals are accelerated: on iOS, 1 week ≈ 3 minutes and
1 year ≈ 1 hour. After each step, check three things: what the app shows, the `entitlements` row
in Supabase, and the RevenueCat customer page.

| # | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| 1 | No paywall before value | Fresh install, finish onboarding without completing a session | The paywall can't be reached (T051) |
| 2 | Paywall content | Open it from Discover preview, Stash limit, Settings and the first-session screen | Local price, "7-day free trial" on yearly only, first-charge date, renewal terms; no plan pre-selected; no timer; `paywall_viewed` has the right `source` |
| 3 | Start yearly trial | Choose Yearly → Start free trial → confirm | Premium unlocks; `entitlements.trial_ends_at` ≈ now + 7 days; `trial_started` fired; Settings → Subscription shows the first-charge date |
| 4 | Trial reminders | Let the trial run; or set `trial_ends_at` to now + 47h, then now + 23h, and invoke `send-notifications` | Push "ends in 2 days", then "ends tomorrow", on every device; Today shows the in-app banner in the last 48h; at most 2 notifications that day |
| 5 | Trial converts | Let the sandbox trial renew | `RENEWAL` webhook; `trial_ends_at` cleared; server `subscription_started` with `from_trial: true` |
| 6 | Cancel during trial | Settings → Subscription → Manage subscription → cancel in the store | Opens the store in one tap; `auto_renew = false`; no more trial reminders; Premium until trial end, then `EXPIRATION` locks it |
| 7 | Monthly, no trial | Choose Monthly | Terms say "charged today"; no trial; `subscription_started` |
| 8 | Refund | Refund via App Store Connect / Play Console test refund | `CANCELLATION` with `CUSTOMER_SUPPORT` → Premium locks at once; saves and streak remain |
| 9 | Billing issue | Play: use the test card "declines after approval" | `billing_issue_at` set; access through the grace period |
| 10 | Cross-device | Sign in with the same account on a second device | Premium shows without purchasing again (entitlements row) |
| 11 | Restore | Reinstall, sign in, tap Restore purchases (paywall and Settings) | Premium restored; the message says so; when nothing is found the message says that |
| 12 | Guest purchase, then sign-in | Buy as a guest, then sign in with an existing account | RevenueCat `TRANSFER`; the entitlement moves to the account |
| 13 | Lapsed user over limits | Expire Premium with more than 20 saves | Saves stay; adding is blocked with the limit message; downloads removed on next sync |
| 14 | Delete account with an active subscription | Settings → Account → Delete | The confirmation says deletion doesn't cancel; the result screen links to the store subscriptions page |
| 15 | Webhook security | `curl` the webhook without the header | 401, no row change |

Record results here:

| Date | Platform / build | Scenarios | Result | Notes |
| --- | --- | --- | --- | --- |
| | | | | |
