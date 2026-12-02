import { describe, expect, it } from 'vitest';

import { creditedMinutes, planSession } from '../src/session';

describe('planSession (FR-006)', () => {
  it('gives 5-minute users a Cards session for any piece', () => {
    expect(planSession(5, 6)).toEqual({ sessionType: 'cards' });
    expect(planSession(5, 14)).toEqual({ sessionType: 'cards' });
  });

  it('gives 10-minute users a Summary session for pieces of 10 minutes or less', () => {
    expect(planSession(10, 10)).toEqual({ sessionType: 'summary' });
    expect(planSession(10, 7)).toEqual({ sessionType: 'summary' });
  });

  it('falls back to Cards with a reason when the piece is longer than 10 minutes', () => {
    expect(planSession(10, 11)).toEqual({
      sessionType: 'cards',
      fallbackReason: 'no_short_summary',
    });
  });

  it('gives 15-minute users a Summary session for any piece', () => {
    expect(planSession(15, 14)).toEqual({ sessionType: 'summary' });
  });
});

describe('creditedMinutes (FR-027)', () => {
  it('credits 5 minutes for Cards and est_minutes for Summary', () => {
    expect(creditedMinutes('cards', 12)).toBe(5);
    expect(creditedMinutes('summary', 12)).toBe(12);
  });
});
