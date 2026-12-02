import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing } from '@/components';

import type { CompletionResult } from '../today/api';

interface Props {
  result: CompletionResult | null;
  /** Completed offline: totals and streak are confirmed when the app syncs (FR-026). */
  offline: boolean;
  /** Cards sessions offer the full summary afterwards (US2 scenario 2). */
  onReadSummary?: () => void;
  onDiscover: () => void;
  onDone: () => void;
}

export function CompletionView({ result, offline, onReadSummary, onDiscover, onDone }: Props) {
  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <AppText variant="display">Session complete</AppText>
      {result ? (
        <View style={styles.stats}>
          <Card style={styles.stat} accessible accessibilityLabel={`${result.streak} day streak`}>
            <AppText variant="display">{result.streak}</AppText>
            <AppText muted>day streak</AppText>
          </Card>
          <Card
            style={styles.stat}
            accessible
            accessibilityLabel={`${result.insights_collected} insights collected`}
          >
            <AppText variant="display">{result.insights_collected}</AppText>
            <AppText muted>insights</AppText>
          </Card>
          <Card
            style={styles.stat}
            accessible
            accessibilityLabel={`${result.minutes_credited} minutes learned`}
          >
            <AppText variant="display">{result.minutes_credited}</AppText>
            <AppText muted>minutes</AppText>
          </Card>
        </View>
      ) : (
        offline && (
          <AppText muted>
            Saved on this device. Your streak updates when you’re back online.
          </AppText>
        )
      )}
      {onReadSummary && (
        <Button label="Read the full summary" variant="secondary" onPress={onReadSummary} />
      )}
      <Button label="Explore more in Discover" variant="secondary" onPress={onDiscover} />
      <Button label="Back to Today" onPress={onDone} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, alignItems: 'center' },
});
