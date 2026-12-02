# Tasks: InsightVault MVP

> Spec Kit file: `/speckit.tasks` → save as `specs/001-insightvault-mvp/tasks.md`

**Input**: `spec.md` (sp.specify.md), `plan.md` (sp.plan.md), `constitution.md` (sp.constitution.md)
**Prerequisites**: plan.md and spec.md approved. All blocking clarifications were answered in spec.md on 2026-11-20 (Free vs Premium, pricing and trial, streak freezes, session sizing, review, day assignment, offline 72h rule). The remaining Open Questions are non-blocking; launch library size (SC-008) must be answered before T117.
**Aligned with**: spec.md of 2026-11-20 (FR numbers below refer to that version) and plan.md revision of 2026-11-20.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on an unfinished task)
- **[Story]**: the user story the task belongs to (US1–US11)
- Paths follow the structure in plan.md

**Story key**: US1 Onboarding · US2 Today session · US3 Content CMS · US4 Stash · US5 Progress · US6 Discover · US7 Audio · US8 Accounts · US9 Subscriptions · US10 Offline · US11 Notifications

---

## Phase 1: Setup (shared infrastructure)

- [X] T001 Create pnpm monorepo with `apps/mobile`, `apps/admin`, `packages/shared`, `supabase/`, `e2e/` per plan.md
- [X] T002 [P] Initialize Expo app with TypeScript and Expo Router in `apps/mobile/`
- [X] T003 [P] Initialize Next.js app with TypeScript in `apps/admin/`
- [X] T004 [P] Initialize Supabase project and local config in `supabase/config.toml`
- [X] T005 [P] Configure ESLint, Prettier and TypeScript project references at repo root
- [X] T006 [P] Set up GitHub Actions CI (lint, type-check, tests) in `.github/workflows/ci.yml`
- [X] T007 [P] Configure EAS Build profiles (development, preview, production) in `apps/mobile/eas.json`
- [X] T008 [P] Add environment templates `apps/mobile/.env.example` and `apps/admin/.env.example`
- [X] T009 [P] Integrate Sentry in mobile and admin apps

**Checkpoint**: app, admin and local Supabase all start; CI passes on an empty build.

---

## Phase 2: Foundational (blocks all user stories)

⚠️ No user-story work starts until this phase is complete.

- [X] T010 Define the 8 goals, daily-time options and format options as constants in `packages/shared/src/constants.ts`
- [X] T011 Write the content template zod schema (counts, 40–60 word cards, required metadata) in `packages/shared/src/content-schema.ts`
- [X] T012 [P] Unit tests for the content schema (valid piece, each rule violation) in `packages/shared/tests/content-schema.test.ts`
- [X] T013 Migration: `goals`, `profiles`, `profile_goals` tables in `supabase/migrations/0001_profiles.sql`
- [X] T014 Migration: content tables (`content_pieces` incl. `approved` and `scheduled` statuses, `est_minutes`, `publish_at`, `current_review_id`; `content_reviews`; `key_insights`, `idea_cards`, `quiz_questions`, `flashcard_points`, `piece_goals`, `piece_topics`, `audio_assets`) in `supabase/migrations/0002_content.sql`
- [X] T015 Migration: user activity tables (`daily_sessions` incl. `session_type`, `synced_at` and `counts_for_streak`; `piece_views`, `quiz_answers`, `saved_items`, `collections`, `collection_items`, `streaks` incl. `freezes_available` 0–2) in `supabase/migrations/0003_activity.sql`
- [X] T016 Migration: `entitlements`, `notification_prefs` (daily and streak toggles only), `push_devices`, `notification_log` (one row per notification, with `local_date` and `device_ids`), `editors` in `supabase/migrations/0004_accounts.sql`
- [X] T017 Row-level security policies for all tables in `supabase/migrations/0005_rls.sql`
- [X] T018 [P] RLS tests (users see only their rows; only published content is public; entitlements service-only; `push_devices` own rows only) in `supabase/tests/rls.test.sql`
- [X] T019 Seed the 8 goals and 10 sample pieces in `supabase/seed/seed.sql`
- [X] T020 Generate typed Supabase client and share types in `packages/shared/src/db-types.ts`
- [X] T021 Enable Supabase anonymous sign-in; create anonymous session on first launch in `apps/mobile/src/services/supabase.ts`
- [X] T022 [P] Set up SQLite cache schema and sync queue in `apps/mobile/src/db/`
- [X] T023 [P] Build design system (colors, type scale with font scaling, buttons, chips, cards) in `apps/mobile/src/components/`
- [X] T024 [P] Integrate PostHog with pseudonymous user ID and event helper in `apps/mobile/src/services/analytics.ts`
- [X] T025 [P] Define all analytics event names and properties (FR-051, incl. `save_limit_reached`, `streak_freeze_used`, `notification_sent`, `session_type` on `session_completed`) in `packages/shared/src/analytics-events.ts`
- [X] T026 Set up tab navigation shell (Today, Discover, Stash, Progress) and settings stack in `apps/mobile/app/(tabs)/_layout.tsx`

**Checkpoint**: schema, RLS and anonymous auth work; app shows empty tab shell.

---

## Phase 3: User Story 3 — Content CMS (Priority: P1) 🎯 MVP

**Goal**: editors create, validate, review and publish template-compliant content.
**Independent test**: an incomplete piece cannot be published; a complete, reviewed piece appears in the app.

- [X] T027 [US3] Editor sign-in and role check (writer / reviewer / admin) in `apps/admin/app/(auth)/`
- [X] T028 [US3] Content list with status filters (draft, in review, approved, scheduled, published, unpublished) in `apps/admin/app/content/page.tsx`
- [X] T029 [US3] Content editor form with all template sections and live word counts in `apps/admin/app/content/[id]/edit/page.tsx`
- [X] T030 [P] [US3] Idea card, quiz question and flashcard sub-editors (add, reorder, delete) in `apps/admin/app/content/[id]/edit/components/`
- [X] T031 [P] [US3] Metadata panel: goal tags (one primary), topics, difficulty, estimated reading time (required), formats, tier, source reference, AI-assisted flag in `apps/admin/app/content/[id]/edit/metadata.tsx`
- [X] T032 [US3] SQL `can_publish(piece_id)` function mirroring the zod schema in `supabase/migrations/0006_publish_validation.sql`
- [X] T033 [P] [US3] Tests for `can_publish` (each rule; every piece needs an approving `content_reviews` row for its current version by a reviewer other than the author (FR-014); AI-assisted also needs the extra checks (FR-015); editing after approval invalidates it; scheduled pieces are re-checked at `publish_at` (FR-017)) in `supabase/tests/publish_validation.test.sql`
- [X] T034 [US3] Review queue for **all** pieces: substance checklist (2–3 non-obvious insights, no filler, quiz tests application) for every piece, plus, when AI-assisted, the extra checks (facts verified against the source, wording original, no disputed claims as settled fact); approval writes a `content_reviews` row and sets status `approved`, in `apps/admin/app/review/page.tsx`
- [X] T035 [US3] Publish, schedule and unpublish actions with validation errors highlighted in the editor; pg_cron job publishes `scheduled` pieces at `publish_at` only if `can_publish` still passes, otherwise leaves them unpublished and notifies the editor in the CMS
- [X] T036 [P] [US3] Audio upload to Supabase Storage with duration detection and narrator type in `apps/admin/app/content/[id]/edit/audio.tsx`
- [X] T037 [P] [US3] Mobile-size preview of a piece, in both Cards and Summary form, in `apps/admin/app/content/[id]/preview/page.tsx`
- [X] T038 [US3] Full-text search vector trigger on publish in `supabase/migrations/0007_search.sql`
- [X] T039 [US3] Write the editorial guidelines doc (original wording, quote limits, no fiction, accuracy flags) in `docs/editorial-guidelines.md`

**Checkpoint**: editors can publish real content. Start content production in parallel from here.

---

## Phase 4: User Story 1 — Install to first insight in 90 seconds (Priority: P1) 🎯 MVP

**Goal**: new users reach a goal-matched first session with no account and no paywall.
**Independent test**: fresh install → first session content in < 90s.

- [X] T040 [P] [US1] Maestro flow: fresh install through first session completion, asserting no paywall or sign-up in `e2e/onboarding.yaml`
- [X] T041 [US1] Welcome screen (logo, name, tagline, punchline, Get Started) in `apps/mobile/app/(onboarding)/welcome.tsx`
- [X] T042 [US1] Goal Selection screen, 1–4 chips, Continue disabled at 0 in `apps/mobile/app/(onboarding)/goals.tsx`
- [X] T043 [P] [US1] Daily Time screen (5/10/15) in `apps/mobile/app/(onboarding)/time.tsx`
- [X] T044 [P] [US1] Format screen (Reading/Listening/Mix) in `apps/mobile/app/(onboarding)/format.tsx`
- [X] T045 [US1] Persist onboarding answers locally and resume mid-flow in `apps/mobile/src/features/onboarding/store.ts`
- [X] T046 [US1] Sync profile, goals and time zone to Supabase when online, and call `update_timezone` whenever the device's time zone changes, in `apps/mobile/src/features/onboarding/sync.ts`
- [X] T047 [US1] "Your first insight is ready" screen with selected goal tags in `apps/mobile/app/(onboarding)/ready.tsx`
- [X] T048 [US1] Bundle one starter piece per goal (JSON) for offline first session in `apps/mobile/src/starter-content/`
- [X] T049 [US1] First-session completion screen (Day 1 streak, 1 insight collected, skippable sign-up / trial prompt) in `apps/mobile/app/(onboarding)/complete.tsx`
- [X] T050 [US1] Request notification permission only after completion screen in `apps/mobile/src/services/notifications.ts`
- [X] T051 [US1] Route guard: paywall route unreachable until `first_session_completed_at` is set in `apps/mobile/app/_layout.tsx`
- [X] T052 [US1] Onboarding analytics events (each step, completion, time to first content)

**Checkpoint**: onboarding works online and offline and meets the 90-second rule.

---

## Phase 5: User Story 2 — Daily Today session (Priority: P1) 🎯 MVP

**Goal**: a personalized daily session with reading, idea cards and quiz.
**Independent test**: user with goals + 10 minutes gets a matched ~10-minute session that completes with a quiz.

- [X] T053 [P] [US2] Unit tests for recommendation ordering (FR-007: goal → session-size eligibility → not yet completed → difficulty → newest) and session sizing (5 min → `cards`; 10 min → `summary` with `est_minutes` ≤ 10, else `cards` with a fallback reason; 15 min → `summary`) in `supabase/tests/recommendation.test.sql`
- [X] T054 [US2] SQL recommendation function respecting `daily_minutes`, `est_minutes` and `piece_views`, returning the session type, in `supabase/migrations/0010_recommendation.sql`
- [X] T055 [US2] `today-session` Edge Function: derives the local date from the stored `profiles.timezone` (FR-011), creates or returns today's session with its `session_type` and any `fallback_reason`, in `supabase/functions/today-session/`
- [X] T056 [US2] Today tab: session card (title, goals, session type, duration, format, fallback message if any), start / resume / completed states in `apps/mobile/app/(tabs)/today.tsx`
- [X] T057 [US2] Summary reader (Hook, Key Insights, What You Can Do Differently, One-Liner, source shown) in `apps/mobile/app/piece/[id].tsx`
- [X] T057a [US2] Cards session flow (the piece's 5–7 idea cards → quiz, then a "Read the full summary" link after completion) in `apps/mobile/src/features/session/CardsSession.tsx`
- [X] T058 [P] [US2] Swipeable idea-card viewer in `apps/mobile/src/features/session/IdeaCards.tsx`
- [X] T059 [P] [US2] Quiz component with immediate feedback and explanation in `apps/mobile/src/features/session/Quiz.tsx`
- [X] T060 [US2] Save and restore reading position (`update_session_progress`) via sync queue
- [X] T061 [US2] `complete-session` Edge Function: set `completed_at` from server time, derive the local date from the stored time zone, record `piece_views`, add minutes (5 for cards, `est_minutes` for summary; FR-027), return streak, freezes and `counted_local_date`, in `supabase/functions/complete-session/`
- [X] T062 [US2] Fallback when no goal-matched content remains (closest goal + honest message)
- [X] T063 [US2] Cache today's session in SQLite for instant open
- [X] T064 [US2] Session analytics events (`session_started`, `session_completed` with `session_type`, `quiz_answered`)
- [X] T065 [P] [US2] Maestro flow: returning user completes Today session in `e2e/today.yaml`

**Checkpoint — MVP core loop**: US3 + US1 + US2 are testable with real users (internal TestFlight / closed testing).

---

## Phase 6: User Story 4 — Stash (Priority: P2)

- [X] T066 [P] [US4] `toggle_save` RPC (free limit 20) and `create_collection` RPC (free limit 1); limits never remove existing items, and a lapsed Premium user above a limit is blocked only from adding (FR-021), with tests, in `supabase/migrations/0011_stash.sql`
- [X] T067 [US4] Save button on idea cards and summaries with visual confirmation in `apps/mobile/src/features/stash/SaveButton.tsx`
- [X] T068 [US4] Stash tab: saved items list, filter by type in `apps/mobile/app/(tabs)/stash.tsx`
- [X] T069 [US4] Collections: create, rename, delete, add/remove items in `apps/mobile/src/features/stash/collections/`
- [X] T070 [US4] `get_stash` security-definer RPC (own rows only; latest published version, or title + source + `available = false` for unpublished pieces) with tests, and the "No longer available" state in the Stash UI
- [X] T071 [US4] Non-blocking limit message (saves and collections) for free and lapsed users linking to Premium info; fire `save_limit_reached`

---

## Phase 7: User Story 5 — Progress and streaks (Priority: P2)

- [X] T072 [P] [US5] Unit tests for streak logic: same-day repeats, local midnight, freeze earned every 7 days and capped at 2, freeze auto-used on a missed day, reset to 0 with no freeze, time-zone change, device-clock change, offline sync within 72h (counts) and after 72h (totals only), in `supabase/tests/streaks.test.sql`
- [X] T073 [US5] Streak update inside `complete_session` using the server-derived local date, freeze earning (FR-025), and the hourly `streak-rollover` job that uses a freeze or resets the streak and fires `streak_freeze_used`, in `supabase/migrations/0012_streaks.sql` and `supabase/functions/streak-rollover/`
- [X] T074 [US5] `get_progress` RPC (current, longest, freezes available, insights, sessions, minutes)
- [X] T075 [US5] Progress tab UI in `apps/mobile/app/(tabs)/progress.tsx`
- [X] T076 [US5] Offline completion reconciliation on sync: queue `{ session_id, client_completed_at }`; server records `synced_at`; counts toward the streak only if synced within 72h of completion and the time is plausible, otherwise counts toward totals only (`counts_for_streak = false`) (FR-026)

---

## Phase 8: User Story 6 — Discover and search (Priority: P2)

- [X] T077 [P] [US6] `search_content` RPC with weighted full-text search and goal filter
- [X] T078 [US6] Discover tab grouped by goal, user's goals first in `apps/mobile/app/(tabs)/discover.tsx`
- [X] T079 [US6] Search screen with suggestions for empty results in `apps/mobile/src/features/discover/Search.tsx`
- [X] T080 [US6] Premium preview (Hook + first insight) with clear unlock explanation for free users

---

## Phase 9: User Story 7 — Audio (Priority: P2)

- [X] T081 [US7] Integrate `react-native-track-player` with background mode and lock-screen controls in `apps/mobile/src/features/audio/player.ts`
- [X] T082 [US7] Player UI: play/pause, ±15s, speed 0.75x–2x in `apps/mobile/src/features/audio/PlayerBar.tsx`
- [X] T083 [US7] Save and restore listening position
- [X] T084 [US7] Handle interruptions (calls, other audio)
- [X] T085 [US7] Summary sessions open in audio mode for "Listening" users; Cards sessions for 5-minute "Listening" users open in text with a "Listen to the full summary (X min)" offer and never autoplay (FR-032)
- [ ] T086 [P] [US7] Test on low-end Android and older iPhone; record results in `docs/device-test-log.md`

---

## Phase 10: User Story 8 — Accounts (Priority: P2)

- [X] T087 [US8] Sign in with Apple in `apps/mobile/src/features/auth/apple.ts`
- [X] T088 [P] [US8] Google Sign-In in `apps/mobile/src/features/auth/google.ts`
- [X] T089 [P] [US8] Email magic link / one-time code in `apps/mobile/src/features/auth/email.ts`
- [X] T090 [US8] Link anonymous user to new identity, keeping all data; tests for merge in `apps/mobile/tests/auth-merge.test.ts`
- [X] T091 [US8] `delete-account` Edge Function and Settings flow with store-cancellation guidance in `supabase/functions/delete-account/`
- [X] T092 [US8] Account screen in `apps/mobile/app/settings/account.tsx`

---

## Phase 11: User Story 9 — Honest subscriptions (Priority: P2)

Pricing confirmed in spec.md: yearly $59.99 with a 7-day free trial; monthly $9.99 with no trial (FR-037).

- [ ] T093 [US9] Create products and offerings in App Store Connect, Google Play Console and RevenueCat (monthly, yearly, trial)
- [X] T094 [US9] Integrate RevenueCat SDK; identify with Supabase user ID in `apps/mobile/src/services/purchases.ts`
- [X] T095 [US9] Paywall screen showing local price, trial length, first-charge date and renewal terms in `apps/mobile/app/paywall.tsx`
- [ ] T096 [US9] Paywall review against Principle IV (no timers, no pre-selected upsells, no second-offer pop-ups); record sign-off in `docs/paywall-review.md`
- [X] T097 [US9] `revenuecat-webhook` Edge Function updating `entitlements` (purchase, renewal, cancel, refund, billing issue) in `supabase/functions/revenuecat-webhook/`
- [X] T098 [US9] Schedule trial-ending reminders (push + in-app) at 48h and 24h before the first charge of the yearly trial (FR-039); the monthly plan has no trial
- [X] T099 [US9] Entitlement gating helper per the Free vs Premium table (FR-043): Discover, Stash limits (20 / 1), audio (free = Today session piece only, FR-033) and downloads, in `apps/mobile/src/features/purchases/entitlements.ts`
- [X] T100 [US9] Settings: "Manage subscription" deep link and "Restore purchases" in `apps/mobile/app/settings/subscription.tsx`
- [X] T101 [P] [US9] Sandbox test plan: trial, conversion, cancel, refund, cross-device, restore in `docs/subscription-test-plan.md`
- [X] T102 [US9] Monetization analytics events (`paywall_viewed`, `trial_started`, `subscription_started`, `subscription_cancelled`)

---

## Phase 12: User Story 10 — Offline downloads (Priority: P3)

- [X] T103 [US10] Download manager for text + audio with progress and storage check in `apps/mobile/src/features/offline/downloads.ts`
- [X] T104 [US10] "Available offline" badges and offline-mode messaging
- [X] T105 [US10] Remove downloads on Premium expiry, or when `get_stash` reports a piece unavailable on sync; manage downloads in `apps/mobile/app/settings/downloads.tsx`

---

## Phase 13: User Story 11 — Notifications (Priority: P3)

- [X] T106 [US11] Register the push token per device in `push_devices` (move token to the signed-in user on account link; disable tokens Expo reports invalid)
- [X] T107 [US11] Reminder time picker and toggles for daily and streak reminders (trial-ending reminders have no toggle, FR-047) in `apps/mobile/app/settings/notifications.tsx`
- [X] T108 [US11] `send-notifications` scheduled Edge Function (daily, streak-at-risk, trial-ending) with 2/day cap, priority order trial > streak-at-risk > daily, one slot reserved on trial-reminder days, no daily or streak reminder after the day's session is complete, sent to all active `push_devices` but counted once, fires `notification_sent` (FR-049, FR-050), in `supabase/functions/send-notifications/`
- [X] T109 [P] [US11] Tests for cap, priority, reserved trial slot (day with all three types due) and skip rules in `supabase/functions/send-notifications/test.ts`
- [X] T110 [US11] Notification copy review against Principle V (no guilt-based wording)

---

## Phase 14: Polish and launch

- [ ] T111 [P] Accessibility pass: font scaling, screen reader labels, contrast (FR-054)
- [ ] T112 [P] Performance pass: Today session < 2s, cold start < 3s; record results (instrumentation in place; device runs pending, see `docs/performance-log.md`)
- [ ] T113 [P] Analytics dashboards: onboarding funnel, retention, monetization, payback (PostHog)
- [ ] T114 [P] Privacy policy, terms of use, and App Store / Google Play privacy labels (drafts in `docs/legal/`; placeholders, legal review, publishing and store labels pending)
- [X] T115 [P] App tracking / consent prompts where required before enabling ad attribution
- [ ] T116 Legal review of editorial guidelines and a sample of 10 published pieces (Principle III)
- [ ] T117 Produce launch library to the agreed size (SC-008), at least 10 pieces per goal
- [ ] T118 [P] App Store and Google Play listings: name, subtitle "Your vault of powerful insights", description, keywords, screenshots
- [ ] T119 [P] Check trademark availability for "InsightVault" in launch markets before submission
- [ ] T120 Closed beta (TestFlight + Play closed testing) with 50–100 users; fix top issues
- [ ] T121 Pre-launch constitution review (Principles I, III, IV) and store submission

---

## Dependencies and Execution Order

### Phase dependencies

- **Setup (1)** → **Foundational (2)** → all user stories.
- **US3 (CMS)** should start first among stories so content production can begin early.
- **US1 → US2**: the Today session builds on onboarding's profile.
- **US4–US8** depend on US2's session and piece screens, but are independent of each other.
- **US9 (Subscriptions)** depends on US8 (accounts) and the open Clarifications.
- **US10 (Offline)** depends on US7 (audio) and US9 (entitlements).
- **US11 (Notifications)** depends on US1 (permission) and US5 (streaks); trial reminders depend on US9.
- **Polish (14)** after all stories planned for launch.

### Parallel opportunities

- All Setup tasks marked [P] run together after T001.
- In Foundational: T022, T023, T024, T025 in parallel once migrations exist.
- After US2: US4, US5, US6, US7 and US8 can be built by different developers in parallel.
- Content production (T117) runs alongside all development once US3 is done.

---

## Implementation Strategy

### MVP first

1. Complete Phases 1–2.
2. Build US3 (CMS) and start writing content.
3. Build US1 and US2.
4. **Stop and validate**: internal testers go from install to completed session; measure time to first content and day-1 return.
5. Run a small paid-ad test to measure cost per install before building monetization in full.

### Incremental delivery

1. Core loop (US3 + US1 + US2) → internal beta
2. Add US4–US8 → wider beta
3. Add US9 → monetization in sandbox, then limited launch
4. Add US10–US11 and Polish → public launch

---

## Notes

- Commit after each task or logical group.
- Write tests marked in each phase before the implementation they cover, and confirm they fail first.
- Stop at any checkpoint to validate a story on its own.
- Anything on the constitution's out-of-scope list goes to the backlog, not into these tasks.
