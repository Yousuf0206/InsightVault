import { GOALS } from '@insightvault/shared';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Icon, PressableScale, Tag, spacing, useTheme } from '@/components';

import { OfflineBadge } from '../offline/OfflineBadge';
import { sourceLabel } from '../session/SummaryReader';
import type { PieceCard } from './api';

/** One piece in Discover or search results; opens the reader (or the Premium preview). */
export function PieceRow({ piece }: { piece: PieceCard }) {
  const router = useRouter();
  const { colors } = useTheme();
  const goal = GOALS.find((g) => g.slug === piece.goals.find((x) => x.isPrimary)?.slug);
  const meta = [
    piece.est_minutes ? `${piece.est_minutes} min` : null,
    goal?.name,
    piece.has_audio ? 'Audio' : null,
    piece.completed ? 'Read' : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${piece.title}${piece.locked ? ', Premium' : ''}. ${meta}`}
      haptic="tap"
      scaleTo={0.98}
      onPress={() =>
        router.push({ pathname: '/piece/[id]', params: { id: piece.id, mode: 'summary' } })
      }
    >
      <Card style={styles.root}>
        <View style={styles.top}>
          {goal && <Tag label={goal.name} goal={goal.slug} />}
          {piece.locked && <Tag label="Premium" tone="primary" icon="diamond" />}
          {piece.completed && <Tag label="Read" tone="success" icon="checkmark" />}
        </View>
        <AppText variant="heading">{piece.title}</AppText>
        <AppText numberOfLines={2} muted>
          {piece.hook}
        </AppText>
        <View style={styles.footer}>
          {piece.est_minutes ? (
            <View style={styles.metaItem}>
              <Icon name="time-outline" size={14} color={colors.textMuted} />
              <AppText variant="caption" muted>
                {piece.est_minutes} min
              </AppText>
            </View>
          ) : null}
          {piece.has_audio && (
            <View style={styles.metaItem}>
              <Icon name="headset-outline" size={14} color={colors.textMuted} />
              <AppText variant="caption" muted>
                Audio
              </AppText>
            </View>
          )}
          <AppText variant="caption" muted style={styles.source} numberOfLines={1}>
            {sourceLabel(piece.source)}
          </AppText>
        </View>
        <OfflineBadge pieceId={piece.id} />
      </Card>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  top: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  source: { flex: 1, textAlign: 'right' },
});
