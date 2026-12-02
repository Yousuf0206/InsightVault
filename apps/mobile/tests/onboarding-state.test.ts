import { describe, expect, it } from '@jest/globals';

import {
  initialState,
  isOnboarded,
  parseState,
  reduce,
  type OnboardingAction,
  type OnboardingState,
} from '../src/features/onboarding/state';

const run = (actions: OnboardingAction[], from: OnboardingState = initialState(0)) =>
  actions.reduce(reduce, from);

const throughFormat: OnboardingAction[] = [
  { type: 'start' },
  { type: 'toggleGoal', goal: 'productivity' },
  { type: 'toggleGoal', goal: 'money-career' },
  { type: 'confirmGoals' },
  { type: 'setDailyMinutes', minutes: 10 },
  { type: 'setFormat', format: 'read' },
];

describe('onboarding reducer (FR-002)', () => {
  it('walks Welcome → Goals → Time → Format → Ready in order', () => {
    const s = run(throughFormat);
    expect(s.step).toBe('ready');
    expect(s.goals).toEqual(['productivity', 'money-career']);
    expect(s.dailyMinutes).toBe(10);
    expect(s.format).toBe('read');
  });

  it('does not continue from Goals with zero goals selected', () => {
    expect(run([{ type: 'start' }, { type: 'confirmGoals' }]).step).toBe('goals');
  });

  it('allows at most 4 goals', () => {
    const s = run([
      { type: 'start' },
      { type: 'toggleGoal', goal: 'productivity' },
      { type: 'toggleGoal', goal: 'money-career' },
      { type: 'toggleGoal', goal: 'confidence' },
      { type: 'toggleGoal', goal: 'relationships' },
      { type: 'toggleGoal', goal: 'creativity' },
    ]);
    expect(s.goals).toHaveLength(4);
    expect(s.goals).not.toContain('creativity');
  });

  it('deselects a goal when toggled again', () => {
    const s = run([
      { type: 'start' },
      { type: 'toggleGoal', goal: 'leadership' },
      { type: 'toggleGoal', goal: 'leadership' },
    ]);
    expect(s.goals).toEqual([]);
  });

  it('records completion times and finishes only after the session', () => {
    let s = run([...throughFormat, { type: 'finish' }]);
    expect(s.step).toBe('ready');
    s = run(
      [
        { type: 'ready', at: '2026-11-25T10:00:00Z' },
        { type: 'contentShown', at: 42_000 },
        { type: 'contentShown', at: 99_000 },
        { type: 'completeSession', at: '2026-11-25T10:05:00Z' },
        { type: 'finish' },
      ],
      s,
    );
    expect(s.onboardingCompletedAt).toBe('2026-11-25T10:00:00Z');
    expect(s.firstContentShownAt).toBe(42_000); // first time only
    expect(s.firstSessionCompletedAt).toBe('2026-11-25T10:05:00Z');
    expect(isOnboarded(s)).toBe(true);
  });

  it('goes back between answer steps but not out of the session', () => {
    expect(run([...throughFormat, { type: 'back' }]).step).toBe('format');
    const inSession = run([...throughFormat, { type: 'ready', at: 'x' }, { type: 'back' }]);
    expect(inSession.step).toBe('session');
  });
});

describe('parseState (FR-005 resume)', () => {
  it('resumes at the saved step', () => {
    const saved = run(throughFormat.slice(0, 4));
    expect(parseState(JSON.stringify(saved), 1).step).toBe('time');
  });

  it('starts fresh on missing or corrupt data', () => {
    expect(parseState(null, 5).step).toBe('welcome');
    expect(parseState('{not json', 5).step).toBe('welcome');
    expect(parseState(JSON.stringify({ version: 2, step: 'ready' }), 5).step).toBe('welcome');
  });

  it('drops unknown goals and repairs a step whose answers are missing', () => {
    const tampered = {
      ...initialState(0),
      step: 'ready',
      goals: ['astrology'],
      dailyMinutes: 10,
      format: 'read',
    };
    const s = parseState(JSON.stringify(tampered), 0);
    expect(s.goals).toEqual([]);
    expect(s.step).toBe('goals');
  });

  it('keeps the reading position inside the first session', () => {
    const saved = run([
      ...throughFormat,
      { type: 'ready', at: 'x' },
      { type: 'setSessionPosition', position: 4 },
    ]);
    expect(parseState(JSON.stringify(saved), 0).sessionPosition).toBe(4);
  });
});
