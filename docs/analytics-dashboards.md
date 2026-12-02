# PostHog dashboards (T113): definitions

Build these in PostHog (Dashboards → New). Events and properties are defined in
`packages/shared/src/analytics-events.ts`. Server-side events (`streak_freeze_used`,
`notification_sent`, `subscription_started` with `from_trial`, `subscription_cancelled`) use the
same distinct id, the Supabase user id.

## 1. Onboarding funnel

Funnel, 30-minute conversion window, ordered:
`onboarding_step_viewed` (step = welcome) → (step = goals) → (step = time) → (step = format) →
(step = ready) → `session_started` → `session_completed`.
Breakdown: `platform`. Add a trend of median `onboarding_completed.time_to_first_content_ms`
(target < 90 000 ms, SC-001).

## 2. Retention

Retention insight: cohort on first `session_completed`, returning on `session_completed`. Days
1, 7 and 30. Breakdown by acquisition source once attribution exists (see
`privacy-and-tracking.md`).

## 3. Monetization

- Funnel: `paywall_viewed` → `trial_started` → `subscription_started` (`from_trial = true`),
  14-day window. Breakdown: `source` on `paywall_viewed`.
- Trend: `subscription_started` by `plan`; `subscription_cancelled` by `refund` and
  `during_trial`.
- Notifications: `notification_sent` vs `notification_opened` by `notification_type` (open rate).

## 4. Payback

Not available from PostHog alone. Export monthly net revenue per cohort from RevenueCat (Charts
→ Cohort LTV) and cost per install from the ad platforms. Join them in a sheet or a PostHog data
warehouse source. Target: payback inside the period set in the business plan.
