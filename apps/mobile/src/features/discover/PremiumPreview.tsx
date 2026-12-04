// T080: Premium preview for free users — the Hook and first insight, with a plain explanation of
// how to unlock the rest (US6 scenario 3, FR-029). No timers or pressure (Principle IV).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, fonts, Icon, spacing, useTheme } from '@/components';
import type { ReaderPiece } from '@/starter-content';

export function PremiumPreview({ piece }: { piece: Pick<ReaderPiece, 'hook' | 'keyInsights'> }) {
  const router = useRouter();
  const { colors } = useTheme();
  const first = piece.keyInsights[0];
  return (
    <View style={styles.root}>
      <AppText variant="heading" style={styles.hook}>
        {piece.hook}
      </AppText>
      {first && (
        <View style={styles.insight}>
          <AppText variant="title">Key insights</AppText>
          <AppText variant="heading">{first.heading}</AppText>
          <AppText>{first.body}</AppText>
        </View>
      )}
      <Card style={styles.unlock}>
        <View style={styles.lockHead}>
          <Icon name="diamond" size={18} color={colors.accent} />
          <AppText variant="heading">This is a Premium piece</AppText>
        </View>
        <AppText>
          You’re reading a preview. Premium unlocks the full summary, its idea cards and quiz, and
          audio for every piece. Your free daily session, quizzes and streaks stay free.
        </AppText>
        <Button
          label="See Premium"
          icon="diamond-outline"
          onPress={() => router.push('/paywall?source=discover_preview')}
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  hook: { fontFamily: fonts.regular },
  insight: { gap: spacing.xs },
  unlock: { gap: spacing.sm },
  lockHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
