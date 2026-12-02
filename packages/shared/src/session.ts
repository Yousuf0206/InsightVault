// Session-sizing rule (spec US2 "Session-sizing rule", FR-006, FR-027).
// The app uses this for the bundled first session; the server recommendation (T054) must
// apply the same rule.
import {
  CARDS_SESSION_MINUTES,
  TEN_MINUTE_SUMMARY_MAX_EST_MINUTES,
  type DailyMinutes,
  type SessionType,
} from './constants';

export type SessionFallbackReason = 'no_short_summary';

export interface SessionPlan {
  sessionType: SessionType;
  /** Set when a 10-minute user gets a Cards session because the piece is too long. */
  fallbackReason?: SessionFallbackReason;
}

/**
 * 5 min → cards; 10 min → summary only if est_minutes ≤ 10, otherwise cards with a reason;
 * 15 min → summary.
 */
export function planSession(dailyMinutes: DailyMinutes, estMinutes: number): SessionPlan {
  if (dailyMinutes === 5) return { sessionType: 'cards' };
  if (dailyMinutes === 10 && estMinutes > TEN_MINUTE_SUMMARY_MAX_EST_MINUTES) {
    return { sessionType: 'cards', fallbackReason: 'no_short_summary' };
  }
  return { sessionType: 'summary' };
}

/** Minutes learned credited for a completed session (FR-027). */
export function creditedMinutes(sessionType: SessionType, estMinutes: number): number {
  return sessionType === 'cards' ? CARDS_SESSION_MINUTES : estMinutes;
}
