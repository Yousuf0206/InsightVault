// Fixed product constants shared by the mobile app, the admin CMS and edge functions.
// Source: spec.md (US1 scenario 1, FR-002, FR-006, FR-021, FR-025, FR-026, FR-027, FR-049).

/** The 8 fixed goals, in display order. Slugs match `goals.slug` in the database seed. */
export const GOALS = [
  { slug: 'productivity', name: 'Productivity' },
  { slug: 'money-career', name: 'Money & Career' },
  { slug: 'confidence', name: 'Confidence' },
  { slug: 'relationships', name: 'Relationships' },
  { slug: 'health-energy', name: 'Health & Energy' },
  { slug: 'leadership', name: 'Leadership' },
  { slug: 'mental-clarity', name: 'Mental Clarity' },
  { slug: 'creativity', name: 'Creativity' },
] as const;

export type GoalSlug = (typeof GOALS)[number]['slug'];
export const GOAL_SLUGS = GOALS.map((g) => g.slug) as readonly GoalSlug[];

/** A user picks 1–4 goals during onboarding (FR-002). */
export const MIN_GOALS = 1;
export const MAX_GOALS = 4;

/** Daily time options in minutes (FR-002). */
export const DAILY_MINUTES_OPTIONS = [5, 10, 15] as const;
export type DailyMinutes = (typeof DAILY_MINUTES_OPTIONS)[number];

/** Learning format options (FR-002). Stored values match `profiles.format`. */
export const FORMAT_OPTIONS = [
  { value: 'read', label: 'Reading' },
  { value: 'listen', label: 'Listening' },
  { value: 'mix', label: 'Mix of both' },
] as const;
export type LearningFormat = (typeof FORMAT_OPTIONS)[number]['value'];

/** Session types (FR-006). */
export const SESSION_TYPES = ['cards', 'summary'] as const;
export type SessionType = (typeof SESSION_TYPES)[number];

/** 10-minute users get a Summary session only from pieces with est_minutes ≤ this (FR-006). */
export const TEN_MINUTE_SUMMARY_MAX_EST_MINUTES = 10;

/** Minutes credited for a Cards session; Summary sessions credit the piece's est_minutes (FR-027). */
export const CARDS_SESSION_MINUTES = 5;

/** Free-tier limits (FR-021). Premium is unlimited. */
export const FREE_SAVE_LIMIT = 20;
export const FREE_COLLECTION_LIMIT = 1;

/** Streak freezes (FR-025). */
export const STREAK_DAYS_PER_FREEZE = 7;
export const MAX_STREAK_FREEZES = 2;

/** Offline completions count toward the streak only if synced within this window (FR-026). */
export const OFFLINE_STREAK_WINDOW_HOURS = 72;

/** Notification cap per user per local day (FR-049). */
export const MAX_NOTIFICATIONS_PER_DAY = 2;

/** Content piece lifecycle statuses (Key Entities: Content Piece). */
export const CONTENT_STATUSES = [
  'draft',
  'in_review',
  'approved',
  'scheduled',
  'published',
  'unpublished',
] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const DIFFICULTIES = ['beginner', 'intermediate', 'advanced'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

export const CONTENT_FORMATS = ['text', 'audio'] as const;
export type ContentFormat = (typeof CONTENT_FORMATS)[number];

export const CONTENT_TIERS = ['free', 'premium'] as const;
export type ContentTier = (typeof CONTENT_TIERS)[number];

export const SOURCE_TYPES = ['book', 'original'] as const;
export type SourceType = (typeof SOURCE_TYPES)[number];

export const NARRATOR_TYPES = ['human', 'premium_ai'] as const;
export type NarratorType = (typeof NARRATOR_TYPES)[number];

export const EDITOR_ROLES = ['writer', 'reviewer', 'admin'] as const;
export type EditorRole = (typeof EDITOR_ROLES)[number];

/**
 * Review checklist (FR-014, FR-015). Keys must match review_checklist_complete() in
 * supabase/migrations/0006_publish_validation.sql.
 */
export const REVIEW_CHECKLIST = {
  substance: [
    { key: 'non_obvious_insights', label: 'Contains 2–3 or more non-obvious insights' },
    { key: 'no_filler', label: 'No generic motivational filler' },
    {
      key: 'quiz_tests_application',
      label: 'Quiz tests understanding and application, not trivia',
    },
  ],
  ai_assisted: [
    { key: 'facts_verified', label: 'Facts verified against the source' },
    { key: 'wording_original', label: 'Wording is original (no close paraphrase)' },
    {
      key: 'no_disputed_claims_as_fact',
      label: 'No disputed or retracted claims presented as settled fact',
    },
  ],
} as const;

export type ReviewChecklist = {
  substance: Record<(typeof REVIEW_CHECKLIST.substance)[number]['key'], boolean>;
  ai_assisted?: Record<(typeof REVIEW_CHECKLIST.ai_assisted)[number]['key'], boolean>;
};
