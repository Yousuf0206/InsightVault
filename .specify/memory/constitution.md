# InsightVault Constitution

> Spec Kit file: `/speckit.constitution` → save as `.specify/memory/constitution.md`
> Product: InsightVault, native mobile app (iOS + Android)
> Tagline: "Your vault of powerful insights"
> Marketing line: "Become smarter every day — in the time it takes to scroll."

These principles override any individual spec, plan or task. If a feature conflicts with a principle, the feature changes, not the principle.

---

## Core Principles

### I. Value Before Anything Else (NON-NEGOTIABLE)

A new user must reach real, relevant content within **90 seconds** of first opening the app.

- No account creation before the first session.
- No paywall, hard or soft, during onboarding.
- Ask only for data that changes the first session: goals, daily time and preferred format.
- The first session must visibly match the goals the user picked.
- Ask for notification permission only **after** the first session is complete.

**Why:** Grok's review and Deepstash's own reviews show that apps in this category win the install, then lose the user in the second and third sessions. The first session is the product's most important screen.

### II. Substance Over Fluff

Every content piece must teach something the user can use.

- Every summary contains at least **2–3 non-obvious insights**.
- Every summary contains a mandatory **"What You Can Do Differently"** section.
- No generic motivational filler ("believe in yourself", "success is a journey").
- Idea cards are 40–60 words and must each carry one real idea.
- Quizzes test understanding and application, not trivia.
- Writing is clear, conversational and respectful of the user's time.

**Why:** "Shallow" and "AI slop" are the most common complaints about competitors. Depth is the main way to stand out.

### III. Original Expression and Accuracy (NON-NEGOTIABLE)

InsightVault summarizes **ideas** in its **own words**. It never reproduces an author's expression.

- Summaries are written in original wording and structure. They are not paraphrased chapter by chapter.
- Quotes from a source are short (one sentence at most), rare and attributed.
- No summaries of fiction. Book-based content covers non-fiction ideas only.
- Every piece names its source (book, author or "original analysis") in metadata and on screen.
- Every AI-assisted draft is reviewed by a human editor for accuracy and originality before publishing.
- Claims that the source itself has since retracted or that research disputes (e.g. contested psychology findings) must be flagged or left out.
- Content policy is reviewed by a lawyer before launch.

**Why:** Copyright risk for summary services is real and rising with AI-written content. One Deepstash card changed names and added events that never happened in the source book. Accuracy is a trust issue.

### IV. Honest Monetization (NON-NEGOTIABLE)

InsightVault earns money only in ways a user would call fair.

- Prices, trial length and renewal terms are shown clearly **before** purchase, in the user's currency.
- A reminder is sent before a free trial converts to paid.
- Cancelling is explained in one tap from Settings (deep link to the store's subscription page).
- "Restore purchases" is always available.
- No fake countdown timers, no pre-checked upsells, no "second offer" pop-ups designed to confuse.
- For the MVP, all purchases go through App Store / Google Play billing. Web checkout is out of scope until this principle can be met on the web too.
- The free tier must be genuinely useful on its own.

**Why:** Billing and cancellation complaints are the main reason Deepstash's review sentiment is declining. Clean billing is both an ethical rule and a positioning advantage.

### V. Respectful Engagement

Habits are built through value, not guilt.

- Notifications are useful (a ready session, a streak at risk) and capped in frequency.
- Users can choose notification time and turn any type off.
- No shame-based copy ("You're falling behind!").
- Streaks reward consistency but allow recovery (e.g. a streak freeze), so a missed day does not erase progress.

### VI. Mobile-First Performance and Offline

InsightVault is a native mobile app, not a web app in a wrapper.

- The Today session renders quickly from cache, even on slow networks.
- Downloaded content (Premium) works fully offline, including audio.
- Audio plays in the background and from the lock screen.
- The app is usable one-handed with large touch targets.
- Accessibility: Dynamic Type / font scaling, screen readers, sufficient contrast.

### VII. Measure What Matters

Every launch decision is backed by data.

- Analytics are in place from the first build, not added later.
- Core events are tracked from the start: onboarding steps, session start/complete, saves, quiz answers, streaks, paywall views, trials, purchases, cancellations.
- The business is judged by **payback**: cost per install, install-to-paid rate, net revenue per payer and renewal rate.
- Experiments are allowed, but never at the expense of Principles I, III or IV.

### VIII. Privacy by Default

- Collect the minimum personal data needed.
- No selling or sharing of personal data for advertising beyond what ad attribution strictly requires, with consent where the platform demands it.
- Users can delete their account and data from inside the app.
- Comply with App Store and Google Play privacy disclosures.

### IX. Scope Discipline

The MVP ships what was approved, and nothing else.

Out of scope for the MVP:

- Full spaced-repetition / flashcard system (data is prepared, feature is not built)
- Video or "visual shorts"
- AI chat ("Explain this idea")
- Multi-day challenges or growth plans
- Home-screen widgets
- Social features or community
- Multiple languages
- AI personalization beyond goal-based rules
- Web checkout

New ideas go to a backlog and are added only through a spec amendment.

---

## Content Standards (from the approved Content Template)

Every content piece contains all of the following before it can be published:

| Part | Rule |
| --- | --- |
| Full Summary | 8–15 minutes of reading. Structure: Hook (2–3 sentences) → 4–7 headed Key Insights → What You Can Do Differently → One-Liner Takeaway |
| Idea Cards | 5–7 cards. Each has a title and a 40–60 word explanation |
| Quiz | 3–5 multiple-choice questions on understanding and application |
| Flashcard Points | 5–10 short points, stored for the future spaced-repetition feature |
| Metadata | Primary goal tags, secondary topics, estimated duration, difficulty (Beginner / Intermediate / Advanced), formats (Text / Audio / Both), source reference |
| Audio | Human or premium AI voice; no low-quality text-to-speech |

The content management system must block publishing when any required part is missing or out of range.

---

## Technical Standards

- One shared codebase for iOS and Android.
- Subscriptions and entitlements are managed through one source of truth (RevenueCat).
- Content is managed in a CMS by editors, never hard-coded in the app.
- All schema changes go through versioned migrations.
- Automated tests cover onboarding, the Today session, entitlements and streak logic before release.

---

## Governance

- This constitution has priority over all other project documents.
- Any change requires: a written proposal, the reason, the impact on existing specs, and approval by the product owner.
- Versioning follows semantic versioning:
  - **MAJOR**: a principle is removed or redefined
  - **MINOR**: a principle or section is added
  - **PATCH**: wording clarified, no change in meaning
- Every plan includes a **Constitution Check**. A violation must be fixed or explicitly justified in the plan's Complexity Tracking table.
- Before each release, the team reviews Principles I, III and IV against the build.

**Version**: 1.0.0 | **Ratified**: 2026-11-18 | **Last Amended**: 2026-11-18
