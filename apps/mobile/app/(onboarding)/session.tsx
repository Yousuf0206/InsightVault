// First session (US1 scenario 5): bundled starter piece for the first chosen goal, sized by the
// session-sizing rule, works offline. Uses the shared SessionFlow.
import { creditedMinutes, planSession } from '@insightvault/shared';
import { useEffect } from 'react';

import { Screen } from '@/components';
import { firstSessionId, trackFirstContentShown } from '@/features/onboarding/analytics';
import { dispatch, getOnboarding, useOnboarding } from '@/features/onboarding/store';
import { syncOnboarding } from '@/features/onboarding/sync';
import { SessionFlow } from '@/features/session/SessionFlow';
import { SessionHeader } from '@/features/session/SessionHeader';
import { track } from '@/services/analytics';
import { starterPieceFor } from '@/starter-content';

/** The onboarding store keeps the position as one number: stage * STAGE + index. */
const STAGE = 100;

export default function FirstSessionScreen() {
  const s = useOnboarding();
  const piece = starterPieceFor(s.goals);
  const plan = planSession(s.dailyMinutes ?? 5, piece.estMinutes);

  useEffect(() => {
    if (getOnboarding().firstContentShownAt === null) {
      dispatch({ type: 'contentShown', at: Date.now() });
      trackFirstContentShown(piece.slug, plan.sessionType);
    }
  }, [piece.slug, plan.sessionType]);

  const finish = () => {
    dispatch({ type: 'completeSession', at: new Date().toISOString() });
    track('session_completed', {
      session_id: firstSessionId(piece.slug),
      piece_id: piece.slug,
      session_type: plan.sessionType,
      minutes_credited: creditedMinutes(plan.sessionType, piece.estMinutes),
      offline: false,
    });
    void syncOnboarding();
  };

  return (
    <Screen>
      <SessionHeader
        piece={piece}
        sessionType={plan.sessionType}
        goals={s.goals}
        fallbackReason={plan.fallbackReason}
      />
      <SessionFlow
        piece={piece}
        sessionType={plan.sessionType}
        position={{
          stage: Math.floor(s.sessionPosition / STAGE),
          index: s.sessionPosition % STAGE,
        }}
        onPositionChange={(p) =>
          dispatch({ type: 'setSessionPosition', position: p.stage * STAGE + p.index })
        }
        onQuizAnswer={(qi, correct) =>
          track('quiz_answered', {
            piece_id: piece.slug,
            question_id: `${piece.slug}#${qi}`,
            is_correct: correct,
          })
        }
        onComplete={finish}
      />
    </Screen>
  );
}
