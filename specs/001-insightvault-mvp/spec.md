# Feature Specification: InsightVault MVP

> Spec Kit file: `/speckit.specify` → save as `specs/001-insightvault-mvp/spec.md`

**Feature Branch**: `001-insightvault-mvp`
**Created**: 2026-11-18
**Status**: Draft
**Input**: Locked product decisions (brand, onboarding, content template, MVP scope, App Store positioning) plus the market report's content and billing requirements.

---

## Overview

InsightVault is a native mobile app (iOS and Android) that gives people a short, personalized daily learning session built from high-quality insights in business, psychology, productivity, money and personal growth. It replaces "doomscrolling" with a few focused minutes that leave the user with ideas they can save, review and apply.

**Promise:** "Become smarter every day — in the time it takes to scroll."

**Who it is for (MVP):** time-poor adults, roughly 25–40, who want to feel they are growing and feel guilty about time lost scrolling. See Clarifications for the open question on audience focus.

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
5. **Given** the user taps "Start Session", **Then** the first session opens directly with content tagged with at least one selected goal.
6. **Given** the user finishes the first session, **Then** they see a completion screen showing "Day 1" streak and "1 insight collected", a skippable prompt to create an account or start a free trial, and only then the notification permission request.
7. **Given** a user who closes the app during onboarding, **When** they reopen it, **Then** they resume at the step where they left.

---

### User Story 2 — Daily personalized session on the Today tab (Priority: P1)

A returning user opens the app and the Today tab shows a session sized to their daily time and matched to their goals. They read or listen, flip through idea cards, answer a short quiz and finish the session.

**Why this priority**: The daily session is the core habit loop and the main reason to return.

**Independent Test**: With a user profile (goals + 10 minutes), open the Today tab and verify a session of roughly 10 minutes, goal-matched, completing with a quiz and a completion state.

**Acceptance Scenarios**:

1. **Given** a user with goals and a time preference, **When** they open the Today tab, **Then** they see today's session with title, goal tags, estimated duration and format.
2. **Given** a session in progress, **When** the user leaves and returns, **Then** they resume at the same position.
3. **Given** a session, **When** the user reaches the end, **Then** they get 3–5 quiz questions with immediate feedback and an explanation per answer.
4. **Given** the user completes the session, **Then** the day counts toward their streak and the session is marked complete.
5. **Given** a user who completed today's session, **When** they return the same day, **Then** they see a completed state and an option to explore more in Discover.
6. **Given** a user has already seen a piece, **Then** the Today session does not repeat it until all goal-matching content has been shown.

---

### User Story 3 — Content management for editors (Priority: P1)

An editor creates a content piece in the CMS following the approved template, attaches audio, tags it, previews it and publishes it. The CMS refuses to publish incomplete or out-of-range content.

**Why this priority**: The app has no value without a library of compliant content at launch.

**Independent Test**: Create a piece with one idea card missing; confirm publishing is blocked with a clear message. Complete it; confirm it publishes and appears in the app.

**Acceptance Scenarios**:

1. **Given** an editor creating a piece, **Then** the form contains all template parts: Hook, 4–7 Key Insights, What You Can Do Differently, One-Liner Takeaway, 5–7 Idea Cards, 3–5 Quiz questions, 5–10 Flashcard points and all metadata fields.
2. **Given** an idea card longer than 60 words or shorter than 40, **When** the editor tries to publish, **Then** publishing is blocked and the card is highlighted.
3. **Given** a piece without a source reference, **Then** it cannot be published.
4. **Given** a piece marked "AI-assisted", **Then** it cannot be published until an editor other than the author marks it "Reviewed for accuracy and originality".
5. **Given** a published piece, **When** an editor unpublishes it, **Then** it disappears from Today, Discover and search, but remains in users' Stash with a "no longer available" note.
6. **Given** a piece, **Then** the editor can preview it as it will appear on a phone before publishing.

---

### User Story 4 — Save ideas to the Stash (Priority: P2)

A user saves an idea card or a whole summary to their Stash and organizes saved items into simple collections.

**Why this priority**: Saving is a key "collect knowledge" behavior and a natural reason to come back.

**Independent Test**: Save three idea cards, create a collection, move two cards into it and confirm they persist after restarting the app.

**Acceptance Scenarios**:

1. **Given** an idea card or summary, **When** the user taps Save, **Then** it appears in the Stash tab immediately, with clear visual confirmation.
2. **Given** a saved item, **When** the user taps Save again, **Then** it is removed from the Stash.
3. **Given** the Stash, **When** the user creates a collection and adds items, **Then** items can belong to more than one collection.
4. **Given** a free user who reaches the free save limit, **Then** they see a clear, non-blocking explanation of the limit and the Premium option. *(Limit to be confirmed — see Clarifications.)*
5. **Given** an anonymous user who later creates an account, **Then** all saved items carry over.

---

### User Story 5 — Progress and streaks (Priority: P2)

A user sees their streak, total insights collected, sessions completed and minutes learned on the Progress tab.

**Why this priority**: Visible progress supports the habit without needing social features.

**Independent Test**: Complete sessions on three consecutive days (simulated dates) and confirm a 3-day streak; skip a day and confirm the streak-freeze rule applies.

**Acceptance Scenarios**:

1. **Given** a completed session today, **Then** the streak counts today once, regardless of how many sessions are completed.
2. **Given** the user's local midnight passes without a completed session, **Then** the streak breaks unless a streak freeze is available, in which case one freeze is used.
3. **Given** the Progress tab, **Then** it shows current streak, longest streak, insights collected, sessions completed and minutes learned.
4. **Given** a user who changes time zones, **Then** the streak uses the device's local date and is never broken by the time-zone change alone.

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

**Independent Test**: Start audio, lock the phone, control playback from the lock screen, then return and confirm position is kept.

**Acceptance Scenarios**:

1. **Given** a summary with audio, **Then** the user can play, pause, skip ±15 seconds and change speed (0.75x–2x).
2. **Given** audio playing, **When** the app goes to the background or the phone is locked, **Then** playback continues and lock-screen controls work.
3. **Given** an interruption (phone call, other audio), **Then** playback pauses and can be resumed.
4. **Given** a user who chose "Listening", **Then** the Today session opens in audio mode by default.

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

**Independent Test**: In a store sandbox, start a trial, confirm the reminder is scheduled, confirm Premium features unlock, cancel via the Settings link and confirm access ends at the end of the period.

**Acceptance Scenarios**:

1. **Given** the paywall, **Then** it shows monthly and yearly plans with exact local prices, trial length, the date the first charge will happen and auto-renewal terms, before the user confirms.
2. **Given** a user starts a free trial, **Then** a reminder (push and in-app) is sent at least 24 hours before the first charge.
3. **Given** Settings, **Then** "Manage subscription" opens the store's subscription page in one tap, and "Restore purchases" is always visible.
4. **Given** a successful purchase on any platform, **Then** Premium access applies to the user's account on all their signed-in devices.
5. **Given** a subscription expires or is refunded, **Then** Premium features lock, but saved items and progress remain.
6. **Given** onboarding, **Then** no paywall is ever shown before the first session is complete.

---

### User Story 10 — Offline downloads (Priority: P3)

A Premium user downloads summaries, including audio, to use without a connection.

**Why this priority**: A Premium benefit; valuable but not needed to prove the core loop.

**Independent Test**: As Premium, download two pieces, enable airplane mode and confirm both open with text and audio.

**Acceptance Scenarios**:

1. **Given** a Premium user, **When** they tap Download, **Then** text and audio are stored on the device and marked "Available offline".
2. **Given** no connection, **Then** downloaded pieces open fully; non-downloaded content shows a clear offline message.
3. **Given** Premium ends, **Then** downloaded content is no longer accessible offline, but stays in the Stash.
4. **Given** low device storage, **Then** the user is warned before a download fails, and can remove downloads from Settings.

---

### User Story 11 — Helpful reminders (Priority: P3)

A user gets a daily reminder at their chosen time and a streak-at-risk reminder, and controls both.

**Why this priority**: Supports retention, but only after the core loop works.

**Independent Test**: Set a reminder for 8:00 PM, skip the session and confirm one reminder arrives; turn reminders off and confirm none arrive.

**Acceptance Scenarios**:

1. **Given** notification permission is granted after the first session, **Then** the user picks a daily reminder time (default suggested from when they completed the first session).
2. **Given** the user has completed today's session, **Then** no daily reminder is sent that day.
3. **Given** any day, **Then** the user receives at most 2 notifications from InsightVault.
4. **Given** Settings, **Then** each notification type can be turned off on its own.

---

### Edge Cases

- **No content matches the user's goals** (small library at launch): fall back to the closest related goal and say so honestly.
- **No connection on first launch**: show a friendly offline screen; bundle one starter piece per goal in the app so onboarding can still reach a first session.
- **User completes all goal-matched content**: suggest adding a goal or exploring Discover; never show an empty Today tab.
- **Purchase made on iOS, user signs in on Android**: Premium applies (via the account).
- **Refund or billing issue**: entitlement updates within minutes of the store notification; grace period follows store rules.
- **Content edited after a user saved it**: the Stash shows the latest published version.
- **Content unpublished**: remains in Stash with a "no longer available" note; downloads are removed.
- **Device date manipulated to keep a streak**: streak uses server-confirmed completion timestamps where online; offline completions are reconciled on next sync.
- **Account deleted while subscription active**: user is warned that store subscriptions must be cancelled in the store.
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

- **FR-006**: The system MUST generate one daily session per user, matched to their goals and sized to their daily time preference.
- **FR-007**: The recommendation logic MUST be rule-based for the MVP: goal match first, then not-yet-seen, then difficulty suitable to the user's history, then newest.
- **FR-008**: The system MUST NOT repeat a completed piece in the Today session until all matching content has been shown.
- **FR-009**: Users MUST be able to resume a session where they left off.
- **FR-010**: Each session MUST end with the piece's 3–5 quiz questions with immediate feedback.

**Content**

- **FR-011**: Every content piece MUST follow the Content Template (Hook, 4–7 Key Insights, What You Can Do Differently, One-Liner Takeaway, 5–7 Idea Cards, 3–5 Quiz questions, 5–10 Flashcard points, required metadata).
- **FR-012**: The CMS MUST block publishing of pieces that violate template rules, including idea-card word counts (40–60) and missing source reference.
- **FR-013**: The CMS MUST require a second-person review for AI-assisted content before publishing.
- **FR-014**: Each piece MUST display its source (book and author, or "Original analysis") to users.
- **FR-015**: Editors MUST be able to preview, publish, schedule and unpublish content.
- **FR-016**: Flashcard points MUST be stored in a structured form for a future spaced-repetition feature, but no flashcard review feature is built in the MVP.

**Stash**

- **FR-017**: Users MUST be able to save and unsave idea cards and summaries.
- **FR-018**: Users MUST be able to create, rename and delete collections, and add a saved item to multiple collections.
- **FR-019**: Free users MAY have a save limit; the limit value is [NEEDS CLARIFICATION: free save limit].

**Progress**

- **FR-020**: The system MUST track current streak, longest streak, insights collected, sessions completed and minutes learned.
- **FR-021**: Streaks MUST be calculated by the user's local calendar date, counting at most one completion per day.
- **FR-022**: The system MUST support streak freezes; number and earning rule [NEEDS CLARIFICATION: e.g. 1 free freeze per week for all users?].

**Discover**

- **FR-023**: Users MUST be able to browse content by goal and search by title, topic, source and tag.
- **FR-024**: Free users MUST see a preview of Premium-only pieces with a clear unlock explanation.

**Audio**

- **FR-025**: Summaries with audio MUST support play/pause, ±15s skip, speed 0.75x–2x, background playback and lock-screen controls.
- **FR-026**: Listening position MUST be saved and restored.

**Accounts**

- **FR-027**: The app MUST support Sign in with Apple, Google Sign-In and email (magic link or one-time code).
- **FR-028**: Anonymous progress MUST be merged into the account on sign-up.
- **FR-029**: Users MUST be able to delete their account and personal data from inside the app.

**Subscriptions**

- **FR-030**: Premium MUST be sold as monthly and yearly auto-renewing subscriptions through App Store and Google Play billing only.
- **FR-031**: The paywall MUST show the exact local price, trial length, first-charge date and renewal terms before purchase.
- **FR-032**: The system MUST send a trial-ending reminder at least 24 hours before the first charge.
- **FR-033**: Settings MUST include "Manage subscription" (one-tap link to the store) and "Restore purchases".
- **FR-034**: Entitlements MUST sync across the user's devices and update after renewals, cancellations, refunds and billing issues.
- **FR-035**: The paywall MUST NOT use countdown timers, pre-selected upsells or follow-up "second offer" pop-ups.
- **FR-036**: The Free vs Premium feature split is [NEEDS CLARIFICATION: see Clarifications; proposed default below].

**Offline**

- **FR-037**: Premium users MUST be able to download pieces (text + audio) for offline use.
- **FR-038**: The app MUST bundle at least one starter piece per goal so onboarding works offline.

**Notifications**

- **FR-039**: Users MUST be able to set a daily reminder time and turn each notification type off.
- **FR-040**: The system MUST send no more than 2 notifications per user per day and no daily reminder after the day's session is complete.

**Analytics and privacy**

- **FR-041**: The system MUST record these events: `onboarding_step_viewed`, `onboarding_completed`, `session_started`, `session_completed`, `quiz_answered`, `item_saved`, `streak_updated`, `paywall_viewed`, `trial_started`, `subscription_started`, `subscription_cancelled`, `audio_played`, `download_completed`, `notification_opened`.
- **FR-042**: Analytics MUST NOT include content of user notes or personal data beyond a pseudonymous user ID.
- **FR-043**: The app MUST meet App Store and Google Play privacy disclosure requirements and ask for tracking consent where required.

**Accessibility**

- **FR-044**: All screens MUST support system font scaling and screen readers, and meet WCAG AA contrast.

### Key Entities

- **User**: an anonymous or signed-in person; has auth identities (Apple, Google, email), time zone and created date.
- **Preferences**: goals (1–4), daily time (5/10/15), format (Reading/Listening/Mix), reminder time, notification settings.
- **Goal**: one of the 8 fixed goals; used for onboarding, tagging and Discover.
- **Content Piece**: a summary with title, hook, key insights, application section, one-liner, source reference, difficulty, duration, formats, goal tags, topics, Free/Premium flag, status (draft, in review, published, unpublished), AI-assisted flag and reviewer.
- **Idea Card**: belongs to a Content Piece; title + 40–60 word body; ordered.
- **Quiz Question**: belongs to a Content Piece; question, 3–4 options, correct option, explanation.
- **Flashcard Point**: belongs to a Content Piece; short front/back text for future use.
- **Audio Asset**: belongs to a Content Piece; file, duration, narrator type (human / premium AI).
- **Daily Session**: a user's assigned piece for a date, with progress position and completion time.
- **Saved Item**: a user's saved idea card or content piece.
- **Collection**: a user-named group of saved items.
- **Streak**: current, longest, last completed date, freezes available.
- **Entitlement**: Premium status, plan, trial end date, expiry, source store.
- **Download**: a content piece stored on a device.

---

## Free vs Premium *(proposed default — confirm in Clarifications)*

| Feature | Free | Premium |
| --- | --- | --- |
| Daily Today session | Yes | Yes |
| Quizzes and streaks | Yes | Yes |
| Discover library | Free-tagged pieces + previews | Full library |
| Audio | Today session only | All pieces |
| Saves in Stash | Limited (e.g. 20) | Unlimited |
| Collections | 1 | Unlimited |
| Offline downloads | No | Yes |
| Ads | None | None |

The MVP has **no ads** in either tier, to keep the experience calm and avoid the "pushy free tier" complaints seen with competitors.

---

## Success Criteria *(mandatory)*

Targets are starting points to confirm after the first paid-acquisition test.

### Measurable Outcomes

- **SC-001**: At least 90% of new users who start onboarding reach first-session content in under 90 seconds.
- **SC-002**: At least 70% of users who start onboarding complete their first session.
- **SC-003**: At least 35% of new users complete a session on day 1 after install, and at least 15% on day 7.
- **SC-004**: The Today session appears in under 2 seconds on a mid-range phone with a normal connection, and instantly from cache for returning users.
- **SC-005**: Fewer than 2% of app-store reviews in the first 3 months mention billing, cancellation or unexpected charges.
- **SC-006**: 100% of published content passes the template validation and has a named source and editor review.
- **SC-007**: Crash-free sessions of at least 99.5% on both platforms.
- **SC-008**: Launch library of at least [NEEDS CLARIFICATION: number] pieces, with at least 10 per goal.
- **SC-009**: Payback on paid acquisition is measured per cohort from launch, with a target of under 12 months (inputs: cost per install, install-to-paid rate, net revenue per payer, renewal rate).

---

## Assumptions

- The MVP launches in English only.
- Launch markets are English-speaking app stores (US, UK, Canada, Australia), unless the audience question below changes this.
- All payments go through App Store and Google Play; no web checkout in the MVP.
- Content is written by the InsightVault team (with AI assistance plus human review), not licensed from publishers.
- One fixed list of 8 goals is used across onboarding, tagging and Discover.

---

## Clarifications Needed

1. **Free vs Premium split**: is the proposed table above correct? What is the free save limit?
2. **Pricing and trial**: monthly and yearly price per market, and trial length (e.g. 7 days on yearly only)?
3. **Audience focus**: the market report recommends a narrower audience (one profession) or an underserved language for cheaper, more efficient growth. Launch as a general self-improvement app, or focus first?
4. **Launch library size**: how many pieces at launch, and the split between book-based and original analysis?
5. **Streak freezes**: how many, and how are they earned?
6. **Minimum OS versions**: proposed iOS 16+ and Android 8.0+.
7. **Content team**: who writes, who reviews, and what is the weekly publishing target?
