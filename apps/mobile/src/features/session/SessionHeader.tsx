import { GOALS, type GoalSlug, type SessionType } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, spacing } from '@/components';
import type { ReaderPiece } from '@/starter-content';

import { sourceLabel } from './SummaryReader';

/** Honest explanations for sessions that don't follow the default rule (FR-006, T062). */
export const FALLBACK_MESSAGES: Record<string, string> = {
  no_short_summary:
    'Today’s piece takes longer than 10 minutes to read, so here are its key ideas as cards.',
  no_goal_match:
    'You’ve read everything for your goals so far, so here’s a related piece from another area.',
  repeat: 'You’ve seen everything in the library for now. Here’s one worth revisiting.',
};

export const sessionLengthLabel = (type: SessionType, estMinutes: number) =>
  type === 'cards' ? 'Cards session · 5 min' : `Summary session · ${estMinutes} min`;

interface Props {
  piece: ReaderPiece;
  sessionType: SessionType;
  /** Goals to show as tags; defaults to all of the piece's goals. */
  goals?: readonly GoalSlug[];
  fallbackReason?: string | null;
}

export function SessionHeader({ piece, sessionType, goals, fallbackReason }: Props) {
  const tags = piece.goals
    .filter((g) => !goals || goals.includes(g.slug))
    .map((g) => GOALS.find((x) => x.slug === g.slug)?.name ?? g.slug);
  const message = fallbackReason ? FALLBACK_MESSAGES[fallbackReason] : undefined;

  return (
    <View style={styles.root}>
      <AppText variant="caption" muted>
        {sessionLengthLabel(sessionType, piece.estMinutes)}
      </AppText>
      <AppText variant="title">{piece.title}</AppText>
      <AppText variant="caption" muted>
        {tags.join(' · ')} — {sourceLabel(piece.source)}
      </AppText>
      {message && <AppText variant="caption">{message}</AppText>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
});
