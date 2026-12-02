import { GOALS } from '@insightvault/shared';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Card, spacing, useTheme } from '@/components';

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
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${piece.title}${piece.locked ? ', Premium' : ''}. ${meta}`}
      onPress={() =>
        router.push({ pathname: '/piece/[id]', params: { id: piece.id, mode: 'summary' } })
      }
      style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
    >
      <Card style={styles.root}>
        <View style={styles.top}>
          <AppText variant="caption" muted style={styles.meta}>
            {meta}
          </AppText>
          {piece.locked && (
            <AppText variant="caption" style={{ color: colors.primary }}>
              Premium
            </AppText>
          )}
        </View>
        <AppText variant="heading">{piece.title}</AppText>
        <OfflineBadge pieceId={piece.id} />
        <AppText numberOfLines={2}>{piece.hook}</AppText>
        <AppText variant="caption" muted>
          {sourceLabel(piece.source)}
        </AppText>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  meta: { flex: 1 },
});
