---
id: 019
title: Analytics opt-out and retention purge
stage: green
date: 2026-12-02
surface: agent
model: claude-opus-5-5
feature: 001-insightvault-mvp
branch: 001-insightvault-mvp
user: Yousuf
command: none
labels: ["privacy", "analytics", "retention", "legal"]
links:
  spec: specs/001-insightvault-mvp/spec.md
  ticket: null
  adr: null
  pr: null
files:
 - supabase/migrations/0018_privacy.sql
 - supabase/functions/_shared/posthog.ts
 - supabase/tests/privacy.test.sql
 - packages/shared/src/db-types.ts
 - apps/mobile/src/services/analytics.ts
 - apps/mobile/app/settings/privacy.tsx
 - apps/mobile/app/settings/index.tsx
 - apps/mobile/tests/analytics-pref.test.ts
 - docs/legal/privacy-policy.md
 - docs/legal/terms-of-use.md
 - docs/privacy-and-tracking.md
tests:
 - apps/mobile jest 53/53 pass (new analytics-pref.test.ts 5/5); tsc pass; lint 0 errors
 - deno check revenuecat-webhook, send-notifications, streak-rollover pass; deno test send-notifications 14/14
 - supabase/tests/privacy.test.sql written, NOT run (local DB port 54322 held by another project)
---

## Prompt

ok, for the privacy policy. what about terms? if it is ok, then implement it also.

## Response snapshot

User chose "off switch in Settings" for analytics. Implemented: Settings → Privacy screen with "Share usage analytics" switch (on by default), device-side PostHog opt-out that survives reset, profiles.analytics_opt_out synced via set_analytics_enabled RPC (re-sent on identify so it follows a guest into a signed-in account), server PostHog capture filters opted-out users and fails closed; daily pg_cron purge of anonymous users inactive 24 months (keeps purchasers, editors, signed-in users). Privacy policy and terms updated (analytics switch, 24-month guest deletion, retention numbers filled). Provider-dashboard checklist (DPAs, retention, region, 2FA) added to docs/privacy-and-tracking.md. db-types.ts edited by hand because local Supabase could not start.

## Outcome

- ✅ Impact: users can opt out of analytics everywhere; stale guest data is deleted automatically.
- 🧪 Tests: JS and Deno green; pgTAP test pending a free DB port.
- 📁 Files: 11
- 🔁 Next prompts: free port 54322, `supabase db reset`, run privacy.test.sql, regenerate db-types.
- 🧠 Reflection: PostHog reset() clears its own opt-out; the app reapplies it.

## Evaluation notes (flywheel)

- Failure modes observed: supabase start blocked by another local project on 54322; typed routes needed manual update in .expo/types.
- Graders run and results (PASS/FAIL): partial PASS (DB untested)
- Prompt variant (if applicable): null
- Next experiment (smallest change to try): n/a
