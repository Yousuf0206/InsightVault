// T045: onboarding state as a pure reducer (unit-tested in tests/onboarding-state.test.ts).
// FR-002 order: Welcome → Goals (1–4) → Daily time → Format → Ready → Session → Completion.
import {
  DAILY_MINUTES_OPTIONS,
  FORMAT_OPTIONS,
  GOAL_SLUGS,
  MAX_GOALS,
  MIN_GOALS,
  type DailyMinutes,
  type GoalSlug,
  type LearningFormat,
} from '@insightvault/shared';

export const STEPS = [
  'welcome',
  'goals',
  'time',
  'format',
  'ready',
  'session',
  'complete',
  'done',
] as const;
export type Step = (typeof STEPS)[number];

export interface OnboardingState {
  version: 1;
  step: Step;
  /** In the order the user picked them; the first one chooses the starter piece. */
  goals: GoalSlug[];
  dailyMinutes: DailyMinutes | null;
  format: LearningFormat | null;
  /** Epoch ms of first app open, for time-to-first-content (90-second rule). */
  firstOpenedAt: number;
  firstContentShownAt: number | null;
  /** ISO time the answers were completed (Ready screen). */
  onboardingCompletedAt: string | null;
  firstSessionCompletedAt: string | null;
  /** Reading position inside the first session, restored on reopen (FR-005). */
  sessionPosition: number;
  /** ISO time profile + goals were last saved to Supabase (T046). */
  syncedAt: string | null;
  /** ISO time the first session was filed on the server (record_first_session). */
  firstSessionRecordedAt: string | null;
}

export type OnboardingAction =
  | { type: 'start' }
  | { type: 'toggleGoal'; goal: GoalSlug }
  | { type: 'confirmGoals' }
  | { type: 'setDailyMinutes'; minutes: DailyMinutes }
  | { type: 'setFormat'; format: LearningFormat }
  | { type: 'ready'; at: string }
  | { type: 'contentShown'; at: number }
  | { type: 'setSessionPosition'; position: number }
  | { type: 'completeSession'; at: string }
  | { type: 'finish' }
  | { type: 'back' }
  | { type: 'synced'; at: string }
  | { type: 'firstSessionRecorded'; at: string }
  /** Signed in to an account that already has answers on the server (T090): use those. */
  | {
      type: 'adoptAccount';
      goals: GoalSlug[];
      dailyMinutes: DailyMinutes;
      format: LearningFormat;
      onboardingCompletedAt: string | null;
      firstSessionCompletedAt: string | null;
      at: string;
    }
  /** Signed out or deleted the account: start again as a new guest. */
  | { type: 'reset'; now: number };

export function initialState(now: number): OnboardingState {
  return {
    version: 1,
    step: 'welcome',
    goals: [],
    dailyMinutes: null,
    format: null,
    firstOpenedAt: now,
    firstContentShownAt: null,
    onboardingCompletedAt: null,
    firstSessionCompletedAt: null,
    sessionPosition: 0,
    syncedAt: null,
    firstSessionRecordedAt: null,
  };
}

/** Steps the user can go back from (not session/complete: the session can't be undone). */
const BACK: Partial<Record<Step, Step>> = {
  goals: 'welcome',
  time: 'goals',
  format: 'time',
  ready: 'format',
};

export function reduce(state: OnboardingState, action: OnboardingAction): OnboardingState {
  switch (action.type) {
    case 'start':
      return state.step === 'welcome' ? { ...state, step: 'goals' } : state;

    case 'toggleGoal': {
      if (state.step !== 'goals') return state;
      if (state.goals.includes(action.goal)) {
        return { ...state, goals: state.goals.filter((g) => g !== action.goal) };
      }
      if (state.goals.length >= MAX_GOALS) return state; // FR-002: at most 4
      return { ...state, goals: [...state.goals, action.goal] };
    }

    case 'confirmGoals':
      return state.step === 'goals' && state.goals.length >= MIN_GOALS
        ? { ...state, step: 'time' }
        : state;

    case 'setDailyMinutes':
      return state.step === 'time'
        ? { ...state, dailyMinutes: action.minutes, step: 'format' }
        : state;

    case 'setFormat':
      return state.step === 'format' ? { ...state, format: action.format, step: 'ready' } : state;

    case 'ready':
      if (state.step !== 'ready' || !state.goals.length || !state.dailyMinutes || !state.format)
        return state;
      return {
        ...state,
        step: 'session',
        onboardingCompletedAt: state.onboardingCompletedAt ?? action.at,
      };

    case 'contentShown':
      return state.firstContentShownAt === null
        ? { ...state, firstContentShownAt: action.at }
        : state;

    case 'setSessionPosition':
      return state.step === 'session'
        ? { ...state, sessionPosition: Math.max(0, action.position) }
        : state;

    case 'completeSession':
      if (state.step !== 'session') return state;
      return { ...state, step: 'complete', firstSessionCompletedAt: action.at };

    case 'finish':
      return state.step === 'complete' ? { ...state, step: 'done' } : state;

    case 'back': {
      const prev = BACK[state.step];
      return prev ? { ...state, step: prev } : state;
    }

    case 'synced':
      return { ...state, syncedAt: action.at };

    case 'firstSessionRecorded':
      return { ...state, firstSessionRecordedAt: action.at };

    case 'adoptAccount':
      return {
        ...state,
        step: 'done',
        goals: action.goals.slice(0, MAX_GOALS),
        dailyMinutes: action.dailyMinutes,
        format: action.format,
        onboardingCompletedAt: action.onboardingCompletedAt ?? state.onboardingCompletedAt ?? action.at,
        firstSessionCompletedAt: action.firstSessionCompletedAt ?? state.firstSessionCompletedAt,
        // The server already has these answers and the first session; don't send ours.
        syncedAt: action.at,
        firstSessionRecordedAt: action.at,
      };

    case 'reset':
      return initialState(action.now);
  }
}

/** Parses persisted JSON, dropping anything invalid so a corrupt store restarts cleanly. */
export function parseState(raw: string | null, now: number): OnboardingState {
  if (!raw) return initialState(now);
  try {
    const s = JSON.parse(raw) as Partial<OnboardingState>;
    if (s.version !== 1 || !STEPS.includes(s.step as Step)) return initialState(now);
    const goals = Array.isArray(s.goals)
      ? s.goals.filter((g): g is GoalSlug => GOAL_SLUGS.includes(g as GoalSlug)).slice(0, MAX_GOALS)
      : [];
    const dailyMinutes = DAILY_MINUTES_OPTIONS.includes(s.dailyMinutes as DailyMinutes)
      ? (s.dailyMinutes as DailyMinutes)
      : null;
    const format = FORMAT_OPTIONS.some((f) => f.value === s.format)
      ? (s.format as LearningFormat)
      : null;
    const base: OnboardingState = {
      ...initialState(typeof s.firstOpenedAt === 'number' ? s.firstOpenedAt : now),
      step: s.step as Step,
      goals,
      dailyMinutes,
      format,
      firstContentShownAt: typeof s.firstContentShownAt === 'number' ? s.firstContentShownAt : null,
      onboardingCompletedAt:
        typeof s.onboardingCompletedAt === 'string' ? s.onboardingCompletedAt : null,
      firstSessionCompletedAt:
        typeof s.firstSessionCompletedAt === 'string' ? s.firstSessionCompletedAt : null,
      sessionPosition: typeof s.sessionPosition === 'number' ? s.sessionPosition : 0,
      syncedAt: typeof s.syncedAt === 'string' ? s.syncedAt : null,
      firstSessionRecordedAt:
        typeof s.firstSessionRecordedAt === 'string' ? s.firstSessionRecordedAt : null,
    };
    return repairStep(base);
  } catch {
    return initialState(now);
  }
}

/** Never resume into a step whose earlier answers are missing. */
function repairStep(s: OnboardingState): OnboardingState {
  const order = STEPS.indexOf(s.step);
  if (order > STEPS.indexOf('goals') && s.goals.length === 0) return { ...s, step: 'goals' };
  if (order > STEPS.indexOf('time') && !s.dailyMinutes) return { ...s, step: 'time' };
  if (order > STEPS.indexOf('format') && !s.format) return { ...s, step: 'format' };
  if (order > STEPS.indexOf('session') && !s.firstSessionCompletedAt)
    return { ...s, step: 'session' };
  return s;
}

export const isOnboarded = (s: OnboardingState) => s.step === 'done';
