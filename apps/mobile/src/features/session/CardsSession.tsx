// T057a: Cards session — the piece's 5–7 idea cards, then its quiz; after completion a
// "Read the full summary" link (it doesn't change completion or minutes, FR-027).
import type { ReaderPiece } from '@/starter-content';

import { SessionFlow, type SessionPosition } from './SessionFlow';

interface Props {
  piece: ReaderPiece;
  position: SessionPosition;
  onPositionChange: (position: SessionPosition) => void;
  onQuizAnswer?: (questionIndex: number, correct: boolean) => void;
  onComplete: () => void;
}

export function CardsSession(props: Props) {
  return <SessionFlow {...props} sessionType="cards" />;
}
