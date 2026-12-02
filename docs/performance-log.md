# Performance pass (T112)

Targets: **cold start < 3 s**, **Today session shown < 2 s** (plan.md performance budget).

## How it is measured

Instrumentation added 2026-12-02 (`src/services/sentry.ts`, `app/_layout.tsx`, `app/(tabs)/today.tsx`):

- Sentry `reactNavigationIntegration` is registered with the Expo Router container, so each screen
  load is a transaction. The first one carries the **App Start** measurement (cold or warm).
- The Today screen renders `<Sentry.TimeToFullDisplay ready />` once the session card is shown
  (cached or fresh), giving **time to full display** for Today.
- Needs `EXPO_PUBLIC_SENTRY_DSN` and a release or development build (not Expo Go: time to
  initial display is off there). `tracesSampleRate` is 0.1; set it to 1.0 for a test build.

Read the numbers in Sentry → Insights → Mobile → App Starts / Screen Loads (p75, per device).

## Device runs: still to do

For each device: force-quit, reopen 5 times (cold start), then open Today 5 times; note p50 and worst.

| Date | Device / OS | Build | Cold start p50 / max | Today TTFD p50 / max | Pass? | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| | Low-end Android (≤ 3 GB RAM) | | | | | |
| | Older iPhone (XR / SE 2) | | | | | |
