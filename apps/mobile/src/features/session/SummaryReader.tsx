// Summary body: Hook, Key Insights, What You Can Do Differently, One-Liner, and the source
// (FR-016). Used by the first session now and the Today reader (T057) later.
import { StyleSheet, View } from 'react-native';

import { AppText, Card, spacing } from '@/components';
import type { ReaderPiece } from '@/starter-content';

export function sourceLabel(source: ReaderPiece['source']): string {
  return source.type === 'book'
    ? `Based on ${source.title} by ${source.author}`
    : 'Original analysis';
}

export function SummaryReader({ piece }: { piece: ReaderPiece }) {
  return (
    <View style={styles.root}>
      <AppText variant="heading" style={styles.hook}>
        {piece.hook}
      </AppText>

      <AppText variant="title">Key insights</AppText>
      {piece.keyInsights.map((k, i) => (
        <View key={i} style={styles.insight}>
          <AppText variant="heading">{k.heading}</AppText>
          <AppText>{k.body}</AppText>
        </View>
      ))}

      <AppText variant="title">What you can do differently</AppText>
      <AppText>{piece.applicationSection}</AppText>

      <Card>
        <AppText variant="label">{piece.oneLiner}</AppText>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  hook: { fontWeight: '400' },
  insight: { gap: spacing.xs },
});
