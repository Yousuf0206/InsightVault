# Implementation Plan: InsightVault MVP

> Spec Kit file: `/speckit.plan` → save as `specs/001-insightvault-mvp/plan.md`

**Branch**: `001-insightvault-mvp` | **Date**: 2026-11-18 | **Spec**: `specs/001-insightvault-mvp/spec.md`
**Input**: Feature specification `sp.specify.md` and constitution `sp.constitution.md`
**Revised**: 2026-11-19, after review: notification priority, server-side streak dates, Stash access to unpublished pieces, review for all pieces, per-device push tokens, session sizing, repo-root layout
**Revised**: 2026-11-20, aligned with the clarified spec: confirmed session sizing (10-min ≤ 10), stored time zone, 72h rule counts totals not streak, `content_reviews` + `approved` status, streak freezes, free limits (20 saves / 1 collection), no trial-reminder toggle, FR renumbering

---

## Summary

Build a cross-platform native mobile app (iOS + Android) that delivers a personalized daily learning session in under 90 seconds from first launch, plus a web-based CMS for editors. The app is offline-friendly, honest about billing and instrumented for payback analysis from day one.

**Approach:** one React Native (Expo) codebase for the app; Supabase (Postgres, Auth, Storage, Edge Functions) as the backend; RevenueCat for subscriptions; a small Next.js admin app as the content CMS; PostHog for analytics.

---

## Technical Context

| Item | Decision |
| --- | --- |
| **Language** | TypeScript (app, admin, edge functions, shared packages) |
| **Mobile framework** | React Native via Expo (managed workflow with dev builds), Expo Router for navigation |
| **Backend** | Supabase: Postgres, Auth, Storage, Edge Functions (Deno), scheduled jobs (pg_cron) |
| **Admin / CMS** | Next.js web app on Supabase, editor-only access |
| **Subscriptions** | RevenueCat (App Store + Google Play), webhooks to Supabase |
| **Audio** | `react-native-track-player` (background playback, lock-screen controls); audio files on Supabase Storage behind a CDN |
| **Local storage** | SQLite (`expo-sqlite`) for cached content, progress queue and downloads index; `expo-file-system` for audio files; secure store for tokens |
| **Push notifications** | Expo Notifications (APNs / FCM), scheduled by Edge Functions |
| **Analytics** | PostHog (product analytics, funnels, feature flags) |
| **Crash reporting** | Sentry |
| **Ad attribution** | Platform-compliant attribution SDK added before paid campaigns (consent where required) |
| **Testing** | Jest + React Native Testing Library (unit/component), Maestro (end-to-end flows), pgTAP or SQL tests for database rules, Vitest for edge functions and admin |
| **CI/CD** | GitHub Actions + EAS Build / EAS Submit; EAS Update for over-the-air JavaScript fixes |
| **Target platforms** | iOS 16+ and Android 8.0+ (to confirm) |
| **Project type** | Mobile app + web admin + backend |
| **Performance goals** | Today session visible < 2s on mid-range phone; instant from cache for returning users; app cold start < 3s |
| **Constraints** | Onboarding works offline (bundled starter content); background audio; no paywall before first session; store billing only |
| **Scale (first year)** | Up to ~100K installs, ~10K daily active users, ~300–1,000 content pieces |

### Why these choices

- **React Native + Expo** over Flutter: one TypeScript language across app, admin and backend; mature libraries for audio, notifications and purchases; over-the-air updates. Flutter would also work; the deciding factor is one language for a small team.
- **Supabase** over Firebase: content is relational (pieces → cards → quiz → tags), Postgres row-level security fits the anonymous-then-signed-in model, and anonymous sign-in is built in.
- **RevenueCat**: the approved scope recommends it; it handles receipts, cross-platform entitlements, trial and renewal webhooks.
- **Custom Next.js CMS** over an off-the-shelf headless CMS: the content template rules (word counts, counts per section, second-person review) must be enforced at publish time, which is simpler in our own admin on the same database.

---

## Constitution Check

*Gate: must pass before Phase 0 and again after Phase 1 design.*

| Principle | How the plan complies | Status |
| --- | --- | --- |
| I. Value before anything | Supabase anonymous auth; onboarding stores answers locally; bundled starter pieces; no paywall route reachable before `first_session_completed` | Pass |
| II. Substance over fluff | CMS enforces template structure and counts; **every** piece (human or AI-written) needs a second editor to complete the substance checklist (2–3 non-obvious insights, no filler, quiz tests application) before publishing | Pass |
| III. Original expression and accuracy | Required `source_reference`; AI-assisted pieces need the additional "accuracy and originality" checks in the same review; fiction category not available; legal review task before launch | Pass |
| IV. Honest monetization | Store billing only via RevenueCat; paywall shows price, trial and first-charge date; trial reminder job; "Manage subscription" deep link; banned patterns listed in paywall review checklist | Pass |
| V. Respectful engagement | Notification cap enforced server-side (max 2/day) with a fixed priority order so the required trial reminder is never crowded out; per-type toggles; streak freezes | Pass |
| VI. Mobile-first and offline | Native app; SQLite cache; downloads; background audio; accessibility tasks | Pass |
| VII. Measure what matters | PostHog events defined in Phase 1; payback dashboard task | Pass |
| VIII. Privacy | Pseudonymous IDs in analytics; in-app account deletion; privacy labels task | Pass |
| IX. Scope discipline | Out-of-scope list mirrored in this plan; flashcard data stored but no review UI | Pass |

No violations. Complexity Tracking table is empty.

---

## Project Structure

### Documentation (this feature)

```text
specs/001-insightvault-mvp/
├── spec.md              # sp.specify.md
├── plan.md              # this file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output (RPC + webhook contracts)
└── tasks.md             # sp.tasks.md
```

### Source Code (repository root)

```text
D:\InsightVault\                     # repository root (no extra insightvault/ level)
├── apps/
│   ├── mobile/                      # React Native (Expo) app
│   │   ├── app/                     # Expo Router screens
│   │   │   ├── (onboarding)/        # welcome, goals, time, format, ready, complete
│   │   │   ├── (tabs)/              # today, discover, stash, progress
│   │   │   ├── piece/[id].tsx       # summary reader + cards + quiz
│   │   │   ├── paywall.tsx
│   │   │   └── settings/            # account, subscription, notifications, downloads
│   │   ├── src/
│   │   │   ├── components/          # design system + shared UI
│   │   │   ├── features/            # onboarding, session, stash, progress, audio, purchases
│   │   │   ├── services/            # supabase, revenuecat, analytics, notifications, storage
│   │   │   ├── db/                  # SQLite schema, cache, sync queue
│   │   │   └── starter-content/     # bundled offline starter pieces (JSON + audio)
│   │   └── tests/                   # unit + component tests
│   └── admin/                       # Next.js CMS for editors
│       ├── app/                     # content list, editor, preview, review queue
│       └── tests/
├── packages/
│   └── shared/                      # types, content template schema (zod), goal list, constants
├── supabase/
│   ├── migrations/                  # SQL migrations
│   ├── functions/                   # edge functions
│   │   ├── today-session/
│   │   ├── complete-session/
│   │   ├── revenuecat-webhook/
│   │   ├── send-notifications/
│   │   └── delete-account/
│   ├── seed/                        # sample content for dev
│   └── tests/                       # SQL / RLS tests
├── e2e/                             # Maestro flows
└── .github/workflows/               # CI
```

Existing tooling folders at the root (`.claude/`, `.specify/`, `.claude-flow/`, `.swarm/`, `.agents/`, `history/`, `specs/`) stay where they are, next to `apps/` and `packages/`.

**Structure decision:** a single monorepo (pnpm workspaces) so the content template schema in `packages/shared` is used by both the CMS (to validate before publishing) and the app (to validate what it renders).

---

## Phase 0: Research

Decisions to confirm and record in `research.md`:

| Topic | Decision | Alternatives considered |
| --- | --- | --- |
| Cross-platform framework | React Native + Expo | Flutter (equally viable; second language) |
| Anonymous-first auth | Supabase anonymous sign-in, linked to Apple/Google/email on sign-up | Local-only profile until sign-up (harder to merge) |
| Recommendation logic | SQL function (FR-007): goal match → session-size eligibility → not yet completed → difficulty fit → newest; precomputed nightly + on demand | ML ranking (out of scope, Principle IX) |
| Streak timezone | Store completion as a UTC timestamp; the server derives the local date from that timestamp and the user's **stored** `profiles.timezone` (FR-011); the app updates the stored time zone when the device's changes; streak computed on local dates | Server-time days (breaks for travelers); device-supplied local date (lets users keep streaks by changing the device clock) |
| Offline completions | App queues `{ session_id, client_completed_at }`; on sync the server records `synced_at`. If `synced_at − client_completed_at` ≤ 72h and the time is plausible (after `started_at`, not in the future), it counts toward the streak for its server-assigned date; otherwise it counts toward totals (sessions, minutes) but **not** the streak (FR-026) | Use sync time as the completion time (would give a streak day the user didn't earn); trust client time unconditionally (date manipulation) |
| Background audio | `react-native-track-player` | `expo-audio` (fewer lock-screen features) |
| Offline sync | Write-ahead queue in SQLite, replayed on reconnect; server is source of truth | Full offline-first sync engine (too heavy for MVP) |
| Paywall | RevenueCat offerings with a custom-built paywall screen that meets Principle IV | RevenueCat hosted paywall templates (review against Principle IV first) |
| Trial reminder | Schedule from RevenueCat `INITIAL_PURCHASE` (trial) webhook: push + in-app 48h and 24h before charge | Rely on store emails only (not enough for Principle IV) |
| Audio production | Human narration for top pieces; premium AI voice for others, reviewed | Device text-to-speech (rejected: quality rule) |
| Search | Postgres full-text search with weighted title/topics/source | External search service (not needed at MVP scale) |

---

## Phase 1: Design

### Data model (`data-model.md`)

| Table | Key fields | Notes |
| --- | --- | --- |
| `goals` | id, slug, name, sort_order | Seeded with the 8 goals |
| `profiles` | user_id (PK, auth.users), timezone, daily_minutes (5/10/15), format (read/listen/mix), onboarding_completed_at, first_session_completed_at, reminder_time | One per user, anonymous or not |
| `profile_goals` | user_id, goal_id | 1–4 rows per user (enforced) |
| `content_pieces` | id, slug, title, hook, one_liner, application_section, source_type (book/original), source_title, source_author, difficulty, est_minutes (editor-entered reading time), formats, tier (free/premium), status (draft/in_review/approved/scheduled/published/unpublished), ai_assisted, author_id, current_review_id, publish_at, published_at, search_vector | Publish blocked by validation function; `scheduled` pieces publish at `publish_at` via pg_cron (FR-017) |
| `content_reviews` | id, piece_id, reviewer_id, piece_updated_at (version reviewed), checklist (jsonb: substance items + AI-assisted items), approved_at | Review entity; reviewer ≠ author (FR-014); an approval is valid only for the version it reviewed |
| `key_insights` | id, piece_id, position, heading, body | 4–7 per piece |
| `idea_cards` | id, piece_id, position, title, body, word_count | 5–7 per piece; 40–60 words |
| `quiz_questions` | id, piece_id, position, prompt, options (jsonb), correct_index, explanation | 3–5 per piece |
| `flashcard_points` | id, piece_id, position, front, back | 5–10 per piece; no UI in MVP |
| `piece_goals` | piece_id, goal_id, is_primary | At least one primary goal |
| `piece_topics` | piece_id, topic | Secondary topics |
| `audio_assets` | id, piece_id, storage_path, duration_sec, narrator_type | Optional per piece |
| `daily_sessions` | id, user_id, local_date, piece_id, session_type (cards/summary), progress (jsonb), started_at, completed_at, synced_at, counts_for_streak | One per user per server-assigned local date |
| `piece_views` | user_id, piece_id, first_seen_at, completed_at | Prevents repeats |
| `quiz_answers` | user_id, question_id, chosen_index, is_correct, answered_at | |
| `saved_items` | id, user_id, item_type (piece/card), item_id, created_at | Free limit 20 enforced by `toggle_save` (FR-021) |
| `collections` / `collection_items` | id, user_id, name / collection_id, saved_item_id | Many-to-many; free limit 1 collection enforced by `create_collection`. When Premium lapses above a limit, nothing is removed; only new saves/collections are blocked |
| `streaks` | user_id, current, longest, last_counted_local_date, freezes_available (0–2), days_since_last_freeze_earned | Updated by `complete_session` and the nightly streak job (FR-025) |
| `entitlements` | user_id, is_premium, plan, trial_ends_at, expires_at, store, updated_at | Written only by RevenueCat webhook |
| `notification_prefs` | user_id, daily_enabled, streak_enabled | One row per user; applies to all devices. No trial toggle: trial-ending reminders are always sent while a trial is active (FR-047) |
| `push_devices` | id, user_id, platform (ios/android), expo_push_token (unique), last_seen_at, disabled_at | One row per device; token moves to the new user on sign-in; disabled when Expo reports it invalid. A notification goes to all active devices but counts once toward the cap |
| `notification_log` | id, user_id, type, local_date, sent_at, device_ids (uuid[]) | One row per notification (not per device); enforces the 2/day cap and priority |
| `editors` | user_id, role (writer/reviewer/admin) | CMS access |

**Row-level security:** users read published content and only their own rows; editors access CMS tables by role; `entitlements` writable only by the service role.

**Stash exception for unpublished content:** RLS still hides unpublished pieces. The Stash is read through `get_stash()`, a `SECURITY DEFINER` function that returns only the user's own saved items. For each one it returns the latest published version, or, if the piece is unpublished, just its title, source and `available = false` (no body), so the app can show "no longer available". When a piece is unpublished, its downloads are removed on the device's next sync, because `get_stash` reports it as unavailable.

**Publish validation** (`can_publish(piece_id)` SQL function, mirrored by the zod schema in `packages/shared`):

- 4–7 key insights; 5–7 idea cards each 40–60 words; 3–5 quiz questions; 5–10 flashcard points
- hook, application section and one-liner present
- source reference present; at least one primary goal; difficulty, duration and formats set
- `est_minutes` set (needed for session sizing)
- an approving `content_reviews` row exists for the current version, by a reviewer other than the author, with all substance checklist items ticked (FR-014, Principle II)
- if `ai_assisted`, the review's extra checks are also ticked: facts verified against the source, wording original, no disputed claims presented as settled fact (FR-015, Principle III)
- any edit after approval invalidates it (version mismatch), so the changed version must be reviewed again
- `can_publish` runs again at `publish_at` for scheduled pieces; on failure the piece stays unpublished and its author is notified in the CMS (FR-017)
- if formats include audio then an audio asset exists

### Contracts (`contracts/`)

| Contract | Type | Input → Output |
| --- | --- | --- |
| `update_timezone` | RPC | `{ timezone }` → `{ ok }`; called when the device's time zone changes; updates `profiles.timezone` |
| `get_today_session` | Edge Function | `{}` → `{ session_id, session_type (cards/summary), piece, resume_position, fallback_reason? }`; server derives the local date from the stored time zone; creates the session if none, using the session-sizing rule |
| `update_session_progress` | RPC | `{ session_id, position }` → `{ ok }` |
| `complete_session` | Edge Function | `{ session_id, client_completed_at? }` → `{ streak, freezes_available, insights_collected, counted_local_date, counts_for_streak }`. Online: server time is used. Offline replay: the 72h rule (see Research). The server computes the local date from the stored time zone; at most one completion counts per local date; minutes added = 5 (cards) or `est_minutes` (summary) (FR-027) |
| `submit_quiz_answer` | RPC | `{ question_id, chosen_index }` → `{ is_correct, explanation }` |
| `toggle_save` | RPC | `{ item_type, item_id }` → `{ saved, limit_reached }`; free limit 20 |
| `create_collection` | RPC | `{ name }` → `{ collection_id?, limit_reached }`; free limit 1 |
| `get_stash` | RPC (security definer) | `{ collection_id? }` → `{ items[]: { saved_item_id, item_type, title, source, available, piece? } }`; own rows only |
| `search_content` | RPC | `{ query, goal_id?, limit, offset }` → `{ results[] }` |
| `get_progress` | RPC | `{}` → `{ current_streak, longest_streak, freezes_available, insights, sessions, minutes }` |
| `streak-rollover` | Scheduled Edge Function | Hourly → for users whose local day just ended without a counted session: use a freeze if available, else reset streak to 0 (FR-025) |
| `revenuecat-webhook` | Edge Function (server) | RevenueCat event → upsert `entitlements`, schedule trial reminders |
| `send-notifications` | Scheduled Edge Function | Every 15 min → daily reminders, streak-at-risk, trial-ending; respects cap and prefs (see Notification priority) |
| `delete-account` | Edge Function | `{}` → deletes user data and auth user; returns store-cancellation guidance |

### Session sizing *(confirmed in spec, 2026-11-20 — FR-006, FR-027, FR-032)*

| Daily time | Session type | Piece eligibility | Contents |
| --- | --- | --- | --- |
| 5 min | `cards` | Any eligible piece | The piece's 5–7 idea cards, then its quiz |
| 10 min | `summary` | `est_minutes` ≤ 10 | Hook, Key Insights, What You Can Do Differently, One-Liner, idea cards, quiz |
| 15 min | `summary` | Any eligible piece | Same as 10 min |

- In a `cards` session, "Read the full summary" is offered after completion. It doesn't change completion or minutes.
- If no eligible piece fits a 10-minute user, the session is `cards` and `get_today_session` returns a `fallback_reason` so the app can say so.
- Minutes learned: 5 for `cards`; `est_minutes` for `summary` (FR-027).
- "Listening" users: `summary` sessions open in audio mode; `cards` sessions open in text with a "Listen to the full summary (X min)" offer and never autoplay (FR-032).
- Free users get audio for the Today session piece only (FR-033); the entitlement helper checks `daily_sessions.piece_id`.
- The session type is stored on `daily_sessions.session_type`.

### Notification priority

The 2-per-day cap (FR-049) counts every notification once, however many devices it reaches. The priority order is fixed (FR-050):

1. **Trial ending** (FR-039, Principle IV). Always sent while a trial is active; it cannot be turned off (FR-047). The reminders go out 48h and 24h before the first charge, so they fall on different local days and each takes at most one slot that day.
2. **Streak at risk**: only if a slot is still free, and not after that day's session is complete.
3. **Daily reminder**: only if a slot is still free, and not after that day's session is complete.

Because the job runs every 15 minutes, a lower-priority push sent earlier in the day could use a slot before the trial reminder comes due. To prevent that, on any local date when a trial reminder is due, the job **reserves one slot** for it, so only one other notification can be sent that day. The cap is counted from `notification_log` per user per local date. Unit tests cover the day when all three types are due.

### Analytics plan

Events from spec FR-051 (including `save_limit_reached`, `streak_freeze_used` and `notification_sent`; `session_completed` carries `session_type`), each with `user_id` (pseudonymous), `platform`, `app_version`, plus event-specific properties (e.g. `goal_ids`, `daily_minutes`, `piece_id`, `plan`). Dashboards:

1. **Onboarding funnel**: welcome → goals → time → format → ready → session_started → session_completed (+ time to first content)
2. **Retention**: day 1 / 7 / 30 by acquisition source
3. **Monetization**: paywall_viewed → trial_started → subscription_started → renewed; cancellations and refunds
4. **Payback**: cost per install (from ad platforms) vs net revenue per cohort

### Quickstart (`quickstart.md`)

1. Install pnpm, Node LTS, Supabase CLI, EAS CLI.
2. `pnpm install`, `supabase start`, `supabase db reset` (runs migrations + seed).
3. Copy `.env.example` → `.env` for mobile and admin (Supabase URL/keys, RevenueCat keys, PostHog key).
4. `pnpm --filter admin dev` to run the CMS; `pnpm --filter mobile start` and open a dev build.
5. Run tests: `pnpm test`; end-to-end: `maestro test e2e/`.

---

## Phase 2: Task planning approach

`/speckit.tasks` produces `tasks.md` organized by user story in priority order:

1. **Setup** and **Foundational** (blocking): monorepo, Supabase schema, auth, shared schema, design system, analytics.
2. **P1 stories**: Content CMS (US3) → Onboarding (US1) → Today session (US2). Together these form the MVP that can be tested with real users.
3. **P2 stories**: Stash (US4), Progress (US5), Discover (US6), Audio (US7), Accounts (US8), Subscriptions (US9).
4. **P3 stories**: Offline downloads (US10), Notifications (US11).
5. **Polish**: accessibility, performance, store listings, privacy labels, legal review, launch checklist.

Tasks marked `[P]` can run in parallel (different files, no dependency).

---

## Milestones

| Milestone | Contents | Exit criteria |
| --- | --- | --- |
| M1 — Foundation | Setup + Foundational | App and CMS run locally; schema + RLS tests pass |
| M2 — Core loop (internal) | US3, US1, US2 | 30+ pieces published; new user reaches first session < 90s; Today session completes with quiz |
| M3 — Habit and value | US4–US8 | Save, progress, discover, audio, sign-in work on both platforms |
| M4 — Monetization | US9 | Sandbox purchase, trial reminder, cancel link, restore, cross-device entitlement |
| M5 — Launch ready | US10, US11, Polish | Store review passed; legal review done; launch library complete; analytics dashboards live |

---

## Risks and Mitigations

| Risk | Mitigation |
| --- | --- |
| Too little content at launch | Start CMS (US3) first; content production runs in parallel with app build |
| Copyright exposure | Constitution Principle III; reviewer checklist; legal review before launch |
| App Store rejection over paywall or account deletion | Follow store guidelines; in-app deletion; clear subscription terms; review paywall before submission |
| Paid acquisition doesn't pay back | Small ad test before scaling; payback dashboard; adjust audience focus (see spec Clarifications) |
| Background audio issues on Android | Early spike in Phase 0; test on low-end devices |
| Streak bugs with time zones | Unit tests for date boundaries, travel scenarios, offline replay and device-clock changes |

---

## Complexity Tracking

*No constitution violations requiring justification.*

| Violation | Why Needed | Simpler Alternative Rejected Because |
| --- | --- | --- |
| — | — | — |
