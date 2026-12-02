// T080: Premium preview for free users — the Hook and first insight, with a plain explanation of
// how to unlock the rest (US6 scenario 3, FR-029). No timers or pressure (Principle IV).
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing } from '@/components';
import type { ReaderPiece } from '@/starter-content';

export function PremiumPreview({ piece }: { piece: Pick<ReaderPiece, 'hook' | 'keyInsights'> }) {
  const router = useRouter();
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
        <AppText variant="label">This is a Premium piece</AppText>
        <AppText>
          You’re reading a preview. Premium unlocks the full summary, its idea cards and quiz, and
          audio for every piece. Your free daily session, quizzes and streaks stay free.
        </AppText>
        <Button
          label="See Premium"
          variant="secondary"
          onPress={() => router.push('/paywall?source=discover_preview')}
        />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  hook: { fontWeight: '400' },
  insight: { gap: spacing.xs },
  unlock: { gap: spacing.sm },
});
