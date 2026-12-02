// T085 (FR-032, FR-033): where audio appears for a piece.
//   startOpen  — the player is shown (Summary sessions for "Listening" users: audio mode)
//   otherwise  — an offer "Listen to the full summary (X min)" that shows the player
// Audio never autoplays; the user presses Play. Pieces without audio show nothing; Premium-only
// audio says so plainly.
import { useEffect, useState } from 'react';

import { AppText, Button } from '@/components';

import { fetchAudioInfo, type AudioInfo } from './player';
import { PlayerBar } from './PlayerBar';

interface Props {
  piece: { id: string; title: string; author?: string };
  fromTodaySession: boolean;
  startOpen: boolean;
}

export function AudioSection({ piece, fromTodaySession, startOpen }: Props) {
  const [info, setInfo] = useState<AudioInfo | null>(null);
  const [open, setOpen] = useState(startOpen);

  useEffect(() => {
    let live = true;
    fetchAudioInfo(piece.id).then(
      (i) => live && setInfo(i),
      () => live && setInfo(null),
    );
    return () => {
      live = false;
    };
  }, [piece.id]);

  if (!info || info.reason === 'unavailable') return null;
  if (!info.allowed || !info.audio) {
    return (
      <AppText variant="caption" muted>
        Audio for this piece is included with Premium. Your Today piece always comes with audio.
      </AppText>
    );
  }
  if (!open) {
    const minutes = Math.max(1, Math.round(info.audio.duration_sec / 60));
    return (
      <Button
        label={`Listen to the full summary (${minutes} min)`}
        variant="secondary"
        onPress={() => setOpen(true)}
      />
    );
  }
  return <PlayerBar piece={piece} info={info} fromTodaySession={fromTodaySession} />;
}
