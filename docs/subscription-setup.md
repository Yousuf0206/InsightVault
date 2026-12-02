# Accounts, subscriptions and notifications: setup runbook

What has to be configured outside the repo for US8 (accounts), US9 (subscriptions) and US11
(notifications). The code is in place. This list is the console and dashboard work (T093) plus
the environment each piece reads.

## 1. Store products (T093, FR-037)

| Store | Product id | Type | Price | Trial |
| --- | --- | --- | --- | --- |
| App Store Connect | `iv_premium_yearly` | Auto-renewable, group "Premium" | $59.99 tier | Introductory offer: free, 1 week |
| App Store Connect | `iv_premium_monthly` | Auto-renewable, group "Premium" | $9.99 tier | none |
| Google Play Console | `iv_premium_yearly` (base plan `yearly`) | Subscription | $59.99 | Offer: free trial P7D, new customers |
| Google Play Console | `iv_premium_monthly` (base plan `monthly`) | Subscription | $9.99 | none |

Other markets use the stores' equivalent price tiers. The paywall shows whatever local price the
store returns and never hard-codes prices.

The product ids must contain `year` or `month`. `apply_revenuecat_event` (0016) derives the plan
from them.

## 2. RevenueCat

- Entitlement **`premium`**, attached to all four products (`PREMIUM_ENTITLEMENT` in
  `apps/mobile/src/services/purchases.ts`).
- Offering **default** (current), with packages **`$rc_annual`** → yearly and **`$rc_monthly`** →
  monthly. The paywall sells only `ANNUAL` and `MONTHLY` package types.
- App user id = Supabase user id. The app calls `Purchases.configure({ appUserID })` and
  `logIn`, so no aliasing setup is needed.
- Webhook: URL `https://<project>.supabase.co/functions/v1/revenuecat-webhook`, Authorization
  header `Bearer <REVENUECAT_WEBHOOK_AUTH>`.
- Transfer behaviour: "Transfer to new App User ID" (the default). It produces `TRANSFER` events,
  which the webhook handles.

## 3. Supabase Auth (US8)

- **Anonymous sign-ins** on. **Manual linking** on (`enable_manual_linking`). The app links
  Apple, Google and email to the guest user.
- **Apple**: provider enabled. Put the iOS bundle id in "Client IDs" (native sign-in, no
  secret needed).
- **Google**: provider enabled with the Web client id and the iOS client id. Turn on **Skip
  nonce check**, because the native iOS SDK sets its own nonce.
- **Email**: OTP length 6. Use the templates in `supabase/templates/` (they show the code,
  `{{ .Token }}`) for *Magic link* and *Change email address*. Set up a production SMTP sender.

## 4. Edge Functions and secrets

```bash
supabase functions deploy delete-account
supabase functions deploy revenuecat-webhook --no-verify-jwt
supabase functions deploy send-notifications --no-verify-jwt
supabase secrets set REVENUECAT_WEBHOOK_AUTH=<long random string> \
  REVENUECAT_SECRET_KEY=<RevenueCat secret API key, optional: deletes the customer on account deletion> \
  POSTHOG_API_KEY=<project key> POSTHOG_HOST=https://us.i.posthog.com \
  EXPO_ACCESS_TOKEN=<optional: Expo push security>
```

pg_cron calls `send-notifications` every 15 minutes and `streak-rollover` hourly once Vault holds
`project_url` and `service_role_key`:

```sql
select vault.create_secret('https://<project>.supabase.co', 'project_url');
select vault.create_secret('<service role key>', 'service_role_key');
```

## 5. App environment (`apps/mobile/.env`, EAS secrets)

Add these to `apps/mobile/.env.example`. It wasn't edited in this change because `.env*` files
are outside the agent's permissions.

| Variable | Used by |
| --- | --- |
| `EXPO_PUBLIC_REVENUECAT_IOS_KEY`, `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY` | `services/purchases.ts` (public SDK keys) |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`, `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` | `features/auth/google.ts` |
| `EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME` | `app.config.ts`: adds the Google Sign-In plugin to native builds |
| `EXPO_PUBLIC_PRIVACY_URL`, `EXPO_PUBLIC_TERMS_URL` | Paywall legal links (required by App Review) |

Push tokens need the EAS project id (`eas init` writes `extra.eas.projectId`).
