// T052: onboarding analytics (FR-051). The starter piece has no server ID while offline, so
// first-session events use the piece slug as piece_id and a stable synthetic session_id.
import { track } from '@/services/analytics';

import type { Step } from './state';
import { getOnboarding } from './store';

const viewed = new Set<Step>();

/** One onboarding_step_viewed per step per app run. */
export function trackStepViewed(step: Step) {
  if (step === 'done' || step === 'session' || viewed.has(step)) return;
  viewed.add(step);
  track('onboarding_step_viewed', { step });
}

export const firstSessionId = (slug: string) => `onboarding:${slug}`;

/** Called once when first-session content is on screen: completes the funnel's timing. */
export function trackFirstContentShown(pieceSlug: string, sessionType: 'cards' | 'summary') {
  const s = getOnboarding();
  if (!s.dailyMinutes || !s.format || s.firstContentShownAt === null) return;
  track('onboarding_completed', {
    goal_ids: s.goals,
    daily_minutes: s.dailyMinutes,
    format: s.format,
    time_to_first_content_ms: s.firstContentShownAt - s.firstOpenedAt,
  });
  track('session_started', {
    session_id: firstSessionId(pieceSlug),
    piece_id: pieceSlug,
    session_type: sessionType,
    is_first_session: true,
  });
}
