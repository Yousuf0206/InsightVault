// Shared session player (FR-006, FR-009, FR-010): Summary → idea cards → quiz, or
// idea cards → quiz for Cards sessions. Position is controlled by the caller so it can be saved
// (onboarding store, or update_session_progress for Today).
import type { SessionType } from '@insightvault/shared';

import { Button } from '@/components';
import type { ReaderPiece } from '@/starter-content';

import { SaveButton } from '../stash/SaveButton';
import { IdeaCards } from './IdeaCards';
import { Quiz } from './Quiz';
import { SummaryReader } from './SummaryReader';

export type Stage = 'reader' | 'cards' | 'quiz';

export interface SessionPosition {
  stage: number;
  index: number;
}

export const START: SessionPosition = { stage: 0, index: 0 };

export function stagesFor(sessionType: SessionType): Stage[] {
  return sessionType === 'summary' ? ['reader', 'cards', 'quiz'] : ['cards', 'quiz'];
}

/** Accepts anything from storage/server and returns a valid position for this session type. */
export function normalizePosition(raw: unknown, sessionType: SessionType): SessionPosition {
  const stages = stagesFor(sessionType);
  const p = (raw ?? {}) as Partial<SessionPosition>;
  const stage = Number.isInteger(p.stage) ? Math.min(Math.max(p.stage!, 0), stages.length - 1) : 0;
  const index = Number.isInteger(p.index) ? Math.max(p.index!, 0) : 0;
  return { stage, index };
}

interface Props {
  piece: ReaderPiece;
  sessionType: SessionType;
  position: SessionPosition;
  onPositionChange: (position: SessionPosition) => void;
  onQuizAnswer?: (questionIndex: number, correct: boolean) => void;
  onComplete: () => void;
}

export function SessionFlow({
  piece,
  sessionType,
  position,
  onPositionChange,
  onQuizAnswer,
  onComplete,
}: Props) {
  const stages = stagesFor(sessionType);
  const stage = stages[position.stage] ?? stages[0]!;
  const next = () => onPositionChange({ stage: position.stage + 1, index: 0 });

  if (stage === 'reader') {
    return (
      <>
        <SummaryReader piece={piece} />
        <Button label="Continue to idea cards" icon="arrow-forward" onPress={next} />
      </>
    );
  }
  if (stage === 'cards') {
    return (
      <IdeaCards
        cards={piece.ideaCards}
        initialIndex={Math.min(position.index, piece.ideaCards.length - 1)}
        onIndexChange={(index) => onPositionChange({ stage: position.stage, index })}
        onDone={next}
        doneLabel="Take the quiz"
        // Starter (bundled) cards have no server id and can't be saved.
        renderCardFooter={(card) =>
          card.id ? <SaveButton itemType="card" itemId={card.id} itemLabel={card.title} /> : null
        }
      />
    );
  }
  return (
    <Quiz
      questions={piece.quizQuestions}
      onAnswer={(qi, _chosen, correct) => onQuizAnswer?.(qi, correct)}
      onComplete={onComplete}
    />
  );
}
