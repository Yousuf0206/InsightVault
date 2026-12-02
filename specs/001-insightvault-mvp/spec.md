# Feature Specification: InsightVault MVP

> Spec Kit file: `specs/001-insightvault-mvp/spec.md`

**Feature Branch**: `001-insightvault-mvp`
**Created**: 2026-11-18
**Last Updated**: 2026-11-20
**Status**: Clarified (blocking questions resolved; non-blocking questions listed at the end)
**Input**: Locked product decisions (brand, onboarding, content template, MVP scope, App Store positioning), the market report's content and billing requirements, and the clarifications of 2026-11-20.

---

## Overview

InsightVault is a native mobile app (iOS and Android) that gives people a short, personalized daily learning session built from high-quality insights in business, psychology, productivity, money and personal growth. It replaces "doomscrolling" with a few focused minutes that leave the user with ideas they can save, review and apply.

**Promise:** "Become smarter every day — in the time it takes to scroll."

**Who it is for (MVP):** time-poor adults, roughly 25–40, who want to feel they are growing and feel guilty about time lost scrolling. Audience focus remains an open, non-blocking question (see Open Questions).

---

## Clarifications

### Session 2026-11-20

- Q: What is the Free vs Premium split, and what is the free save limit? → A: Free gets the daily Today session, quizzes, streaks, free-tagged Discover pieces with previews of Premium pieces, 20 saves and 1 collection. Premium gets the full library, audio on all pieces, unlimited saves and collections, and offline downloads. No ads in either tier.
- Q: What are the prices and trial terms? → A: Yearly $59.99 (USD) with a 7-day free trial; monthly $9.99 (USD) with no trial. Other markets use the equivalent App Store / Google Play price tiers. Prices are a starting point to validate in the first paid-acquisition test.
- Q: How do streak freezes work? → A: Users earn 1 freeze for every 7 consecutive days of streak, and can hold at most 2. The rule is the same for Free and Premium.
- Q: How are sessions sized for 5, 10 and 15 minutes, and what do 5-minute "Listening" users get? → A: 5 min = Cards session (the piece's 5–7 idea cards + quiz). 10 min = Summary session using a piece with an estimated reading time of 10 minutes or less. 15 min = Summary session using any piece. 5-minute "Listening" users get the Cards session in text, with a clear offer to play the full summary audio; audio never autoplays for them.
- Q: Who reviews content before publishing? → A: Every piece needs approval from a second editor (not its author). AI-assisted pieces get additional accuracy and originality checks.
- Q: Which calendar day does a session count for? → A: The server decides, using the user's stored time zone and the completion timestamp. The phone's own date is not trusted.
- Q: How are sessions completed offline handled? → A: An offline completion counts toward the streak for its local date only if it reaches the server within 72 hours of completion. Later syncs are recorded in history but do not change the streak.

---

## User Scenarios & Testing *(mandatory)*

### User Story 1 — From install to first insight in 90 seconds (Priority: P1)

A new user opens the app for the first time, picks what they want to improve, how much time they have and how they like to learn, and immediately starts a session matched to their goals, without creating an account or seeing a paywall.

**Why this priority**: This is the first impression and the main driver of retention. Nothing else matters if users leave here.

**Independent Test**: Install a fresh build, complete onboarding and confirm a goal-matched session opens within 90 seconds, with no sign-up or paywall shown.

**Acceptance Scenarios**:

1. **Given** a first-time user on the Welcome screen, **When** they tap "Get Started", **Then** they see the Goal Selection screen with 8 goal chips (Productivity, Money & Career, Confidence, Relationships, Health & Energy, Leadership, Mental Clarity, Creativity).
2. **Given** the Goal Selection screen, **When** the user has selected 0 goals, **Then** "Continue" is disabled; **When** they have selected 4, **Then** further chips cannot be selected.
3. **Given** goals are selected, **When** the user continues, **Then** they choose daily time (5, 10 or 15 minutes) and then format (Reading, Listening, Mix of both).
4. **Given** onboarding answers are complete, **When** the "Your first insight is ready" screen shows, **Then** it displays the selected goals (e.g. "Selected for: Productivity + Money & Career") and a "Start Session" button.
5. **Given** the user taps "Start Session", **Then** the first session opens directly, sized by the session-sizing rule, with content tagged with at least one selected goal.
6. **Given** the user finishes the first session, **Then** they see a completion screen showing "Day 1" streak and "1 insight collected", a skippable prompt to create an account or start a free trial, and only then the notification permission request.
7. **Given** a user who closes the app during onboarding, **When** they reopen it, **Then** they resume at the step where they left.

---

### User Story 2 — Daily personalized session on the Today tab (Priority: P1)

A returning user opens the app and the Today tab shows a session sized to their daily time and matched to their goals. They read or listen, go through idea cards, answer a short quiz and finish the session.

**Why this priority**: The daily session is the core habit loop and the main reason to return.

**Independent Test**: For each daily-time setting (5, 10, 15), open the Today tab and verify the session type and length follow the session-sizing rule, are goal-matched, and complete with a quiz.

#### Session-sizing rule

| Daily time | Session type | Content used | Contents |
| --- | --- | --- | --- |
| 5 min | Cards session | Any eligible piece | The piece's 5–7 idea cards, then its quiz |
| 10 min | Summary session | A piece with estimated reading time ≤ 10 minutes | Hook, Key Insights, What You Can Do Differently, One-Liner, idea cards, quiz |
| 15 min | Summary session | Any eligible piece | Same as the 10-minute session |

If no eligible piece fits a 10-minute user, the system uses a Cards session instead and says so, rather than giving them a longer summary.

**Acceptance Scenarios**:

1. **Given** a user with goals and a time preference, **When** they open the Today tab, **Then** they see today's session with title, goal tags, session type, estimated duration and format.
2. **Given** a 5-minute user, **Then** the session is a Cards session (idea cards + quiz), and a "Read the full summary" link is offered after completion.
3. **Given** a 10-minute user, **Then** the session uses a piece with estimated reading time of 10 minutes or less.
4. **Given** a 15-minute user, **Then** the session may use any eligible piece.
5. **Given** a session in progress, **When** the user leaves and returns, **Then** they resume at the same position.
6. **Given** a session, **When** the user reaches the end, **Then** they get the piece's 3–5 quiz questions with immediate feedback and an explanation per answer.
7. **Given** the user completes the session, **Then** the server determines the calendar day it counts for, using the user's stored time zone and the completion time, and the day counts toward their streak.
8. **Given** a user who completed today's session, **When** they return the same day, **Then** they see a completed state and an option to explore more in Discover.
9. **Given** a user has already completed a piece, **Then** the Today session does not repeat it until all eligible goal-matching content has been shown.

---

### User Story 3 — Content management for editors (Priority: P1)

An editor creates a content piece in the CMS following the approved template, attaches audio, tags it, previews it and sends it for review. A second editor approves it, and it is published immediately or at a scheduled time. The CMS refuses to publish incomplete or out-of-range content.

**Why this priority**: The app has no value without a library of compliant content at launch.

**Independent Test**: Create a piece with one idea card missing and confirm publishing is blocked. Complete it, have a second editor approve it, and confirm it appears in the app. Schedule another piece, edit it into an invalid state before its time, and confirm it does not publish.

**Acceptance Scenarios**:

1. **Given** an editor creating a piece, **Then** the form contains all template parts: Hook, 4–7 Key Insights, What You Can Do Differently, One-Liner Takeaway, 5–7 Idea Cards, 3–5 Quiz questions, 5–10 Flashcard points and all metadata fields.
2. **Given** an idea card longer than 60 words or shorter than 40, **When** the editor tries to submit or publish, **Then** the action is blocked and the card is highlighted.
3. **Given** a piece without a source reference, **Then** it cannot be published.
4. **Given** any piece, **Then** it cannot be published until a second editor, who is not its author, approves it.
5. **Given** a piece marked "AI-assisted", **Then** the reviewer must also complete the extra checks: facts verified against the source, wording original (no close paraphrase), and no disputed claims presented as settled fact.
6. **Given** a piece scheduled for a future time, **When** that time arrives, **Then** it publishes only if it still passes validation and approval; otherwise it stays unpublished and the editor is notified.
7. **Given** a published piece, **When** an editor unpublishes it, **Then** it disappears from Today, Discover and search, but remains visible in users' Stash with a "no longer available" note.
8. **Given** a piece, **Then** the editor can preview it as it will appear on a phone, in both Cards and Summary form, before publishing.

---

### User Story 4 — Save ideas to the Stash (Priority: P2)

A user saves an idea card or a whole summary to their Stash and organizes saved items into collections.

**Why this priority**: Saving is a key "collect knowledge" behavior and a natural reason to come back.

**Independent Test**: As a free user, save 20 items and confirm the 21st shows the limit message; create a collection and confirm a second collection shows the limit message; confirm saves persist after restarting the app.

**Acceptance Scenarios**:

1. **Given** an idea card or summary, **When** the user taps Save, **Then** it appears in the Stash tab immediately, with clear visual confirmation.
2. **Given** a saved item, **When** the user taps Save again, **Then** it is removed from the Stash.
3. **Given** the Stash, **When** a user creates collections and adds items, **Then** items can belong to more than one collection.
4. **Given** a free user with 20 saved items, **When** they try to save another, **Then** they see a clear, non-blocking explanation of the limit and the Premium option; nothing already saved is removed.
5. **Given** a free user with 1 collection, **When** they try to create another, **Then** they see the same kind of explanation.
6. **Given** a Premium user whose subscription ends with more than 20 saves or more than 1 collection, **Then** everything stays visible, but new saves and collections are blocked until they are under the free limits or resubscribe.
7. **Given** a saved piece that is later unpublished, **Then** it stays visible in the Stash with a "no longer available" note.
8. **Given** an anonymous user who later creates an account, **Then** all saved items carry over.

---

### User Story 5 — Progress and streaks (Priority: P2)

A user sees their streak, freezes available, total insights collected, sessions completed and minutes learned on the Progress tab.

**Why this priority**: Visible progress supports the habit without needing social features.

**Independent Test**: Complete sessions on 7 consecutive server-determined days and confirm a freeze is earned; skip a day and confirm the freeze is used; complete a session offline and sync after 80 hours and confirm the streak is not changed.

**Acceptance Scenarios**:

1. **Given** a completed session today, **Then** the streak counts today once, regardless of how many sessions are completed.
2. **Given** a user reaches each multiple of 7 consecutive days, **Then** they earn 1 streak freeze, up to a maximum of 2 held at once.
3. **Given** a day passes in the user's time zone without a completed session, **Then** one freeze is used automatically if available; otherwise the streak resets to 0.
4. **Given** the Progress tab, **Then** it shows current streak, longest streak, freezes available, insights collected, sessions completed and minutes learned.
5. **Given** a session completed offline, **When** it syncs within 72 hours of completion, **Then** it counts toward the streak for the day the server assigns it; **When** it syncs later than 72 hours, **Then** it counts toward sessions completed and minutes learned but not the streak.
6. **Given** a user who changes time zones, **Then** the streak is never broken by the time-zone change alone.
7. **Given** a completed session, **Then** minutes learned increase by the session type's value: 5 for a Cards session, or the piece's estimated reading time for a Summary session.

---

### User Story 6 — Discover and search (Priority: P2)

A user browses content by goal and searches by keyword or topic.

**Why this priority**: Lets engaged users go beyond the single daily session.

**Independent Test**: Open Discover, filter by "Leadership", then search "habits"; confirm relevant results and that each opens the summary.

**Acceptance Scenarios**:

1. **Given** the Discover tab, **Then** content is grouped by the 8 goals, with the user's own goals shown first.
2. **Given** a search term, **Then** results match title, topics, author/source and goal tags, and an empty result shows suggestions instead of a blank screen.
3. **Given** a piece marked Premium, **When** a free user opens it, **Then** they see a preview (Hook + first insight) and a clear explanation of how to unlock it.

---

### User Story 7 — Audio listening (Priority: P2)

A user listens to a summary, including with the screen locked or the app in the background.

**Why this priority**: The format choice in onboarding ("Listening" / "Mix") must be honored from day one.

**Independent Test**: Start audio, lock the phone, control playback from the lock screen, then return and confirm position is kept. As a 5-minute "Listening" user, confirm audio does not autoplay and the full-audio offer is shown.

**Acceptance Scenarios**:

1. **Given** a summary with audio, **Then** the user can play, pause, skip ±15 seconds and change speed (0.75x–2x).
2. **Given** audio playing, **When** the app goes to the background or the phone is locked, **Then** playback continues and lock-screen controls work.
3. **Given** an interruption (phone call, other audio), **Then** playback pauses and can be resumed.
4. **Given** a 10- or 15-minute user who chose "Listening", **Then** the Summary session opens in audio mode by default.
5. **Given** a 5-minute user who chose "Listening", **Then** the Cards session opens in text, with a clear "Listen to the full summary (X min)" option; audio does not autoplay.
6. **Given** a free user, **Then** audio is available for the Today session piece only; other pieces' audio requires Premium.

---

### User Story 8 — Account and sign-in (Priority: P2)

A user creates an account with Apple, Google or email to keep their progress across devices, and can delete their account from inside the app.

**Why this priority**: Required to protect progress and purchases; delayed until after first value by design.

**Independent Test**: Use the app anonymously, save items, then sign in with Apple; reinstall the app, sign in and confirm saves, streak and preferences are restored.

**Acceptance Scenarios**:

1. **Given** an anonymous user, **When** they create an account, **Then** all progress, saves and preferences are linked to the new account.
2. **Given** sign-in on a second device, **Then** progress, saves and Premium status appear there.
3. **Given** Settings, **When** the user chooses "Delete account", **Then** they confirm, and their account and personal data are deleted. They are told how to cancel any active store subscription, since deleting the account does not cancel it.
4. **Given** the email option, **Then** sign-in uses a magic link or one-time code, so no password needs to be managed.

---

### User Story 9 — Subscribe to Premium, honestly (Priority: P2)

A user sees what Premium includes, the exact price and trial terms, subscribes through the App Store or Google Play, gets a reminder before the trial ends, and can find out how to cancel in one tap.

**Why this priority**: The revenue model; also the area where competitors lose trust.

**Independent Test**: In a store sandbox, start the yearly trial, confirm reminders are scheduled, confirm Premium features unlock, cancel via the Settings link and confirm access ends at the end of the period. Confirm the monthly plan offers no trial.

**Acceptance Scenarios**:

1. **Given** the paywall, **Then** it shows the yearly plan ($59.99 equivalent, 7-day free trial) and the monthly plan ($9.99 equivalent, no trial), with exact local prices, the date the first charge will happen and auto-renewal terms, before the user confirms.
2. **Given** a user starts the yearly trial, **Then** reminders (push and in-app) are sent 48 hours and 24 hours before the first charge.
3. **Given** Settings, **Then** "Manage subscription" opens the store's subscription page in one tap, and "Restore purchases" is always visible.
4. **Given** a successful purchase on any platform, **Then** Premium access applies to the user's account on all their signed-in devices.
5. **Given** a subscription expires or is refunded, **Then** Premium features lock, but saved items and progress remain.
6. **Given** onboarding, **Then** no paywall is ever shown before the first session is complete.

---

### User Story 10 — Offline downloads (Priority: P3)

A Premium user downloads summaries, including audio, to use without a connection.

**Why this priority**: A Premium benefit; valuable but not needed to prove the core loop.

**Independent Test**: As Premium, download two pieces, enable airplane mode and confirm both open with text and audio. Unpublish one in the CMS, reconnect, and confirm its download is removed on sync.

**Acceptance Scenarios**:

1. **Given** a Premium user, **When** they tap Download, **Then** text and audio are stored on the device and marked "Available offline".
2. **Given** no connection, **Then** downloaded pieces open fully; non-downloaded content shows a clear offline message.
3. **Given** Premium ends, **Then** downloaded content is no longer accessible offline, but stays in the Stash.
4. **Given** a downloaded piece that has been unpublished, **When** the device next syncs, **Then** the download is removed and the Stash shows the "no longer available" note.
5. **Given** low device storage, **Then** the user is warned before a download fails, and can remove downloads from Settings.

---

### User Story 11 — Helpful reminders (Priority: P3)

A user gets a daily reminder at their chosen time, a streak-at-risk reminder and, during a trial, a trial-ending reminder, and controls each type.

**Why this priority**: Supports retention, but only after the core loop works.

**Independent Test**: Set a reminder for 8:00 PM on two devices, skip the session and confirm one reminder arrives on each device; during a trial's final 48 hours, confirm the trial reminder is sent even when the other types would fill the daily cap.

**Acceptance Scenarios**:

1. **Given** notification permission is granted after the first session, **Then** the user picks a daily reminder time (default suggested from when they completed the first session).
2. **Given** the user has completed today's session, **Then** no daily or streak reminder is sent that day.
3. **Given** any day, **Then** the user receives at most 2 notifications from InsightVault.
4. **Given** more than 2 notifications are due on one day, **Then** they are sent in priority order: (1) trial-ending reminder, (2) streak-at-risk, (3) daily reminder. One of the 2 daily slots is always reserved for a trial-ending reminder when one is due.
5. **Given** a user signed in on several devices, **Then** each device's push token is stored separately, and notifications reach all of the user's active devices.
6. **Given** Settings, **Then** daily and streak reminders can each be turned off on their own. Trial-ending reminders are sent while a trial is active, in keeping with honest billing.

---

### Edge Cases

- **No content matches the user's goals** (small library at launch): fall back to the closest related goal and say so honestly.
- **No eligible piece of 10 minutes or less for a 10-minute user**: give a Cards session and say so, never a longer summary.
- **No connection on first launch**: show a friendly offline screen; bundle one starter piece per goal in the app so onboarding can still reach a first session.
- **User completes all goal-matched content**: suggest adding a goal or exploring Discover; never show an empty Today tab.
- **Purchase made on iOS, user signs in on Android**: Premium applies (via the account).
- **Refund or billing issue**: entitlement updates within minutes of the store notification; grace period follows store rules.
- **Content edited after a user saved it**: the Stash shows the latest published version.
- **Content unpublished**: remains visible in Stash with a "no longer available" note; downloads are removed on next sync.
- **Scheduled piece becomes invalid before its publish time**: it does not publish; the editor is notified.
- **Device date changed to keep a streak**: the server assigns the day from the stored time zone and the completion timestamp; the device date is ignored.
- **Offline completion synced after more than 72 hours**: recorded in history and totals, but does not change the streak.
- **Premium lapses with more than 20 saves**: nothing is removed; new saves are blocked until under the limit or resubscribed.
- **Account deleted while subscription active**: user is warned that store subscriptions must be cancelled in the store.
- **Device removed or reinstalled**: its old push token is deactivated when the store reports it invalid.
- **Very large font settings**: all onboarding and session screens remain usable.

---

## Requirements *(mandatory)*

### Functional Requirements

**Onboarding**

- **FR-001**: The app MUST let a new user reach first-session content without creating an account.
- **FR-002**: Onboarding MUST consist of: Welcome → Goal Selection (1–4 of 8 goals) → Daily Time (5/10/15 min) → Format (Reading/Listening/Mix) → First Session Ready → Session → Completion.
- **FR-003**: The app MUST NOT display a paywall before the first session is completed.
- **FR-004**: The app MUST request notification permission only after the first session is completed.
- **FR-005**: Onboarding progress MUST persist if the app is closed mid-flow.

**Today session and recommendations**

- **FR-006**: The system MUST generate one daily session per user, matched to their goals and following the session-sizing rule (5 min = Cards session; 10 min = Summary session with a piece of ≤ 10 minutes; 15 min = Summary session with any piece).
- **FR-007**: The recommendation logic MUST be rule-based for the MVP: goal match first, then session-size eligibility, then not-yet-completed, then difficulty suitable to the user's history, then newest.
- **FR-008**: The system MUST NOT repeat a completed piece in the Today session until all eligible matching content has been shown.
- **FR-009**: Users MUST be able to resume a session where they left off.
- **FR-010**: Each session MUST end with the piece's 3–5 quiz questions with immediate feedback.
- **FR-011**: The server MUST determine which calendar day a session counts for, using the user's stored time zone and the completion timestamp; the device date MUST NOT be used.

**Content**

- **FR-012**: Every content piece MUST follow the Content Template (Hook, 4–7 Key Insights, What You Can Do Differently, One-Liner Takeaway, 5–7 Idea Cards, 3–5 Quiz questions, 5–10 Flashcard points, required metadata including estimated reading time).
- **FR-013**: The CMS MUST block publishing of pieces that violate template rules, including idea-card word counts (40–60) and a missing source reference.
- **FR-014**: Every piece MUST be approved by a second editor who is not its author before publishing.
- **FR-015**: AI-assisted pieces MUST additionally pass the reviewer's accuracy and originality checks before approval.
- **FR-016**: Each piece MUST display its source (book and author, or "Original analysis") to users.
- **FR-017**: Editors MUST be able to preview, publish, schedule and unpublish content. A scheduled piece MUST publish at its scheduled time only if it still passes validation and approval; otherwise it MUST stay unpublished and notify the editor.
- **FR-018**: Flashcard points MUST be stored in a structured form for a future spaced-repetition feature, but no flashcard review feature is built in the MVP.

**Stash**

- **FR-019**: Users MUST be able to save and unsave idea cards and summaries.
- **FR-020**: Users MUST be able to create, rename and delete collections, and add a saved item to multiple collections.
- **FR-021**: Free users MUST be limited to 20 saved items and 1 collection; Premium users are unlimited. Reaching a limit MUST never remove existing items.
- **FR-022**: Saved pieces that are later unpublished MUST remain visible in the Stash with a "no longer available" note.

**Progress**

- **FR-023**: The system MUST track current streak, longest streak, freezes available, insights collected, sessions completed and minutes learned.
- **FR-024**: Streaks MUST count at most one completion per server-determined calendar day.
- **FR-025**: Users MUST earn 1 streak freeze per 7 consecutive streak days, holding at most 2; a freeze MUST be used automatically on a missed day when available. The rule is the same for Free and Premium.
- **FR-026**: An offline completion MUST count toward the streak only if it reaches the server within 72 hours of completion; later completions MUST count toward totals but not the streak.
- **FR-027**: Minutes learned MUST be counted by session type: 5 for a Cards session; the piece's estimated reading time for a Summary session.

**Discover**

- **FR-028**: Users MUST be able to browse content by goal and search by title, topic, source and tag.
- **FR-029**: Free users MUST see a preview (Hook + first insight) of Premium-only pieces with a clear unlock explanation.

**Audio**

- **FR-030**: Summaries with audio MUST support play/pause, ±15s skip, speed 0.75x–2x, background playback and lock-screen controls.
- **FR-031**: Listening position MUST be saved and restored.
- **FR-032**: Summary sessions for "Listening" users MUST open in audio mode. Cards sessions for 5-minute "Listening" users MUST open in text with an offer to play the full summary audio; audio MUST NOT autoplay.
- **FR-033**: Free users MUST have audio for the Today session piece only; Premium users MUST have audio for all pieces.

**Accounts**

- **FR-034**: The app MUST support Sign in with Apple, Google Sign-In and email (magic link or one-time code).
- **FR-035**: Anonymous progress MUST be merged into the account on sign-up.
- **FR-036**: Users MUST be able to delete their account and personal data from inside the app.

**Subscriptions**

- **FR-037**: Premium MUST be sold as auto-renewing subscriptions through App Store and Google Play billing only: yearly at $59.99 (USD) with a 7-day free trial, and monthly at $9.99 (USD) with no trial. Other markets MUST use the equivalent store price tiers.
- **FR-038**: The paywall MUST show the exact local price, trial length (if any), first-charge date and renewal terms before purchase.
- **FR-039**: The system MUST send trial-ending reminders (push and in-app) 48 hours and 24 hours before the first charge.
- **FR-040**: Settings MUST include "Manage subscription" (one-tap link to the store) and "Restore purchases".
- **FR-041**: Entitlements MUST sync across the user's devices and update after renewals, cancellations, refunds and billing issues.
- **FR-042**: The paywall MUST NOT use countdown timers, pre-selected upsells or follow-up "second offer" pop-ups.
- **FR-043**: The Free vs Premium split MUST follow the table in the Free vs Premium section.

**Offline**

- **FR-044**: Premium users MUST be able to download pieces (text + audio) for offline use.
- **FR-045**: Downloads of pieces that have been unpublished MUST be removed on the next sync.
- **FR-046**: The app MUST bundle at least one starter piece per goal so onboarding works offline.

**Notifications**

- **FR-047**: Users MUST be able to set a daily reminder time and turn daily and streak reminders off individually.
- **FR-048**: Push tokens MUST be stored per device, so a user can receive notifications on each of their active devices.
- **FR-049**: The system MUST send no more than 2 notifications per user per day, and no daily or streak reminder after the day's session is complete.
- **FR-050**: When notifications compete for the daily cap, the system MUST use the priority order: trial-ending reminder, then streak-at-risk, then daily reminder, and MUST reserve one daily slot for a trial-ending reminder when one is due.

**Analytics and privacy**

- **FR-051**: The system MUST record these events: `onboarding_step_viewed`, `onboarding_completed`, `session_started`, `session_completed` (with session type), `quiz_answered`, `item_saved`, `save_limit_reached`, `streak_updated`, `streak_freeze_used`, `paywall_viewed`, `trial_started`, `subscription_started`, `subscription_cancelled`, `audio_played`, `download_completed`, `notification_sent`, `notification_opened`.
- **FR-052**: Analytics MUST NOT include personal data beyond a pseudonymous user ID.
- **FR-053**: The app MUST meet App Store and Google Play privacy disclosure requirements and ask for tracking consent where required.

**Accessibility**

- **FR-054**: All screens MUST support system font scaling and screen readers, and meet WCAG AA contrast.

### Key Entities

- **User**: an anonymous or signed-in person; has auth identities (Apple, Google, email), stored time zone and created date.
- **Preferences**: goals (1–4), daily time (5/10/15), format (Reading/Listening/Mix), reminder time, notification settings.
- **Goal**: one of the 8 fixed goals; used for onboarding, tagging and Discover.
- **Content Piece**: a summary with title, hook, key insights, application section, one-liner, source reference, difficulty, estimated reading time, formats, goal tags, topics, Free/Premium flag, status (draft, in review, approved, scheduled, published, unpublished), scheduled publish time, AI-assisted flag, author and reviewer.
- **Review**: a second editor's approval of a piece, with checklist results (including the AI-assisted checks) and timestamp.
- **Idea Card**: belongs to a Content Piece; title + 40–60 word body; ordered.
- **Quiz Question**: belongs to a Content Piece; question, 3–4 options, correct option, explanation.
- **Flashcard Point**: belongs to a Content Piece; short front/back text for future use.
- **Audio Asset**: belongs to a Content Piece; file, duration, narrator type (human / premium AI).
- **Daily Session**: a user's assigned piece and session type (Cards / Summary) for a server-determined date, with progress position, completion time and sync time.
- **Saved Item**: a user's saved idea card or content piece.
- **Collection**: a user-named group of saved items.
- **Streak**: current, longest, last counted date, freezes available.
- **Entitlement**: Premium status, plan, trial end date, expiry, source store.
- **Download**: a content piece stored on a device.
- **Push Device**: a user's device with its push token, platform, last active time and active flag.
- **Notification Log**: each notification sent, with type, device and time; used to enforce the cap and priority.

---

## Free vs Premium *(confirmed 2026-11-20)*

| Feature | Free | Premium |
| --- | --- | --- |
| Daily Today session (Cards or Summary by time setting) | Yes | Yes |
| Quizzes, streaks and streak freezes | Yes | Yes |
| Discover library | Free-tagged pieces + previews of Premium pieces | Full library |
| Audio | Today session piece only | All pieces |
| Saves in Stash | 20 | Unlimited |
| Collections | 1 | Unlimited |
| Offline downloads | No | Yes |
| Ads | None | None |

**Pricing (USD reference):** yearly $59.99 with a 7-day free trial; monthly $9.99 with no trial. Local prices use store price tiers.

---

## Success Criteria *(mandatory)*

Targets are starting points to confirm after the first paid-acquisition test.

### Measurable Outcomes

- **SC-001**: At least 90% of new users who start onboarding reach first-session content in under 90 seconds.
- **SC-002**: At least 70% of users who start onboarding complete their first session.
- **SC-003**: At least 35% of new users complete a session on day 1 after install, and at least 15% on day 7.
- **SC-004**: The Today session appears in under 2 seconds on a mid-range phone with a normal connection, and instantly from cache for returning users.
- **SC-005**: Fewer than 2% of app-store reviews in the first 3 months mention billing, cancellation or unexpected charges.
- **SC-006**: 100% of published content passes template validation, has a named source and has a second-editor approval.
- **SC-007**: Crash-free sessions of at least 99.5% on both platforms.
- **SC-008**: Launch library of at least [NEEDS CLARIFICATION: number] pieces, with at least 10 per goal, including enough pieces of 10 minutes or less for 10-minute users.
- **SC-009**: Payback on paid acquisition is measured per cohort from launch, with a target of under 12 months (inputs: cost per install, install-to-paid rate, net revenue per payer, renewal rate).
- **SC-010**: Yearly-trial-to-paid conversion and refund rates are tracked from launch, to validate the $59.99 / $9.99 pricing.

---

## Assumptions

- The MVP launches in English only.
- Launch markets are English-speaking app stores (US, UK, Canada, Australia), unless the audience question below changes this.
- All payments go through App Store and Google Play; no web checkout in the MVP.
- Content is written by the InsightVault team (with AI assistance plus human review), not licensed from publishers.
- One fixed list of 8 goals is used across onboarding, tagging and Discover.
- Every piece has an editor-entered estimated reading time, used for the session-sizing rule.

---

## Open Questions (non-blocking)

These do not block Phases 1–14 from starting, but should be answered before launch.

1. **Audience focus**: the market report recommends a narrower audience (one profession) or an underserved language for cheaper, more efficient growth. Launch as a general self-improvement app, or focus first?
2. **Launch library size**: how many pieces at launch, and the split between book-based and original analysis? (SC-008)
3. **Minimum OS versions**: proposed iOS 16+ and Android 8.0+.
4. **Content team**: who writes, who reviews, and what is the weekly publishing target?
5. **Short audio highlights (future)**: add 2–3 minute audio highlights to the content template so 5-minute "Listening" users get a true audio session? This would be a template change and needs a constitution-compliant spec amendment.
