import { GOALS, type GoalSlug, type SessionType } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Icon, spacing, Tag, useTheme } from '@/components';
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
  const { colors } = useTheme();
  const tags = piece.goals
    .filter((g) => !goals || goals.includes(g.slug))
    .map((g) => ({ slug: g.slug, name: GOALS.find((x) => x.slug === g.slug)?.name ?? g.slug }));
  const message = fallbackReason ? FALLBACK_MESSAGES[fallbackReason] : undefined;

  return (
    <View style={styles.root}>
      <AppText variant="overline" style={{ color: colors.accent }}>
        {sessionLengthLabel(sessionType, piece.estMinutes)}
      </AppText>
      <AppText variant="display" style={styles.title}>
        {piece.title}
      </AppText>
      <View style={styles.tags}>
        {tags.map((t) => (
          <Tag key={t.slug} label={t.name} goal={t.slug} />
        ))}
        <AppText variant="caption" muted style={styles.source}>
          {sourceLabel(piece.source)}
        </AppText>
      </View>
      {message && (
        <View style={[styles.note, { backgroundColor: colors.primarySoft }]}>
          <Icon name="information-circle" size={18} color={colors.onPrimarySoft} />
          <AppText variant="caption" style={[styles.flex, { color: colors.onPrimarySoft }]}>
            {message}
          </AppText>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm, marginBottom: spacing.xs },
  title: { fontSize: 30, lineHeight: 36 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  source: { marginLeft: 2 },
  note: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md - 4,
    borderRadius: 14,
    alignItems: 'flex-start',
  },
  flex: { flex: 1 },
});
