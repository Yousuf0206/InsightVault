# Privacy data inventory, store labels and tracking consent (T114, T115)

Built from the code as of 2026-11-26. Re-check it whenever an SDK or table is added.

## What the app collects

| Data | Where | Linked to the user? | Purpose | Shared with |
| --- | --- | --- | --- | --- |
| Email address (only if the user signs in with email, Apple or Google) | Supabase Auth | Yes | Account, sign-in | Supabase (processor) |
| Apple / Google account identifier | Supabase Auth | Yes | Sign-in | Supabase |
| Pseudonymous user id (UUID) | Supabase, PostHog, RevenueCat | Yes | App function, analytics, purchases | Processors only |
| Goals, daily time, format, time zone, reminder time | `profiles`, `profile_goals` | Yes | Personalisation | – |
| Sessions, quiz answers, saves, collections, streaks | activity tables | Yes | App function, progress | – |
| Purchase history / subscription status | RevenueCat, `entitlements` | Yes | Premium access | RevenueCat, Apple/Google |
| Push token, platform | `push_devices` | Yes | Reminders | Expo push service, APNs/FCM |
| Product interaction events (FR-051) | PostHog | Pseudonymous id only (FR-052) | Analytics | PostHog |
| Crash logs and diagnostics | Sentry (`sendDefaultPii: false`) | No | App stability | Sentry |

The app does **not** collect names, contacts, location, photos, IDFA/AAID, or browsing history,
and shows no ads. Analytics never include email or free text (`services/analytics.ts`).

Deletion: Settings → Account → Delete account removes the auth user and every personal row
(cascade, tested in `supabase/tests/delete_account.test.sql`) and the RevenueCat customer.
PostHog person deletion is manual: use the PostHog "Delete person" action with the user id when
asked, or schedule it as a follow-up.

## App Store privacy label (draft)

- Data linked to you: **Contact info** (email address: app functionality), **Identifiers** (user
  ID: app functionality, analytics), **Purchases** (purchase history: app functionality),
  **Usage data** (product interaction: app functionality, analytics).
- Data not linked to you: **Diagnostics** (crash data, performance data).
- Data used to track you: **None.**

## Google Play Data safety (draft)

- Collected: email address (optional; account management), user IDs, purchase history, app
  interactions, crash logs, diagnostics. None of it is sold. Encrypted in transit. Users can
  request deletion in the app.
- Shared: none (service providers acting on our behalf are not "sharing" under Play's definition).

## Tracking consent (T115): decision

No App Tracking Transparency prompt or consent banner is shown in the MVP, **because nothing
the app does counts as tracking**. There is no ad SDK, no IDFA/AAID access, and no data is
combined with other companies' data for advertising. PostHog and Sentry are first-party
analytics and diagnostics.

Before adding ad attribution (for example an MMP for the paid-acquisition test in plan.md):

1. Add `expo-tracking-transparency` and ask for permission (`NSUserTrackingUsageDescription`)
   before the SDK starts. Start the SDK only on `granted`.
2. In the EU/UK, show a consent screen before any attribution SDK runs (Play and GDPR).
3. Update both store labels ("Data used to track you": Identifiers, Usage data) and this file.

## Still needed before submission

- [ ] Privacy policy and terms of use: drafted 2026-12-02 in `docs/legal/` (governing law
      Pakistan, written for a worldwide audience). Fill the `[PLACEHOLDERS]`, have counsel review,
      publish them and set `EXPO_PUBLIC_PRIVACY_URL` / `EXPO_PUBLIC_TERMS_URL`.
- [ ] Enter the labels above in App Store Connect and Play Console.

## Data minimisation controls (added 2026-12-02)

In the app and database:

- **Analytics switch:** Settings → Privacy → "Share usage analytics", on by default
  (`app/settings/privacy.tsx`, `src/services/analytics.ts`). Turning it off opts the device out of
  PostHog and sets `profiles.analytics_opt_out`. Server events (`_shared/posthog.ts`) skip
  opted-out users, and send nothing if the opt-out list can't be read.
- **Retention:** `purge_inactive_anonymous_users(24)` runs daily at 03:30 UTC (pg_cron,
  `migrations/0018_privacy.sql`). It deletes guests with no activity for 24 months, except those
  with a purchase record, and tests live in `supabase/tests/privacy.test.sql`.
- **Service key:** no Supabase service-role key appears anywhere under `apps/` (checked 2026-12-02).
  It stays in Edge Function secrets only.

Still to do by hand, in each provider's dashboard:

- [ ] PostHog: set data retention to 24 months; accept the DPA; choose the EU cloud if most
      users will be in Europe (set `EXPO_PUBLIC_POSTHOG_HOST` and `POSTHOG_HOST` to match).
- [ ] Sentry: set event retention to 90 days; accept the DPA.
- [ ] Supabase: accept the DPA; pick the project region before launch (it can't be moved
      later); confirm backups and point-in-time recovery retention (the policy says 30 days).
- [ ] RevenueCat: accept the DPA.
- [ ] Turn on two-factor sign-in for Supabase, PostHog, Sentry, RevenueCat, Expo, App Store
      Connect and Play Console.
