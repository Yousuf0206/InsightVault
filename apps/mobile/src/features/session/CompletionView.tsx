import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText, Button, spacing, StatTile, useTheme } from '@/components';

import type { CompletionResult } from '../today/api';
import { Celebration } from './Celebration';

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
  const { colors } = useTheme();
  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <Celebration title="Session complete" subtitle="Another idea in your vault." />
      {result ? (
        <Animated.View entering={FadeInDown.delay(320).duration(420)} style={styles.stats}>
          <StatTile
            value={result.streak}
            label="day streak"
            icon="flame"
            tint={{ fg: colors.streak, bg: colors.streakSoft }}
          />
          <StatTile value={result.insights_collected} label="insights" icon="bulb" />
          <StatTile
            value={result.minutes_credited}
            label="minutes"
            icon="time"
            tint={{ fg: colors.success, bg: colors.successSoft }}
          />
        </Animated.View>
      ) : (
        offline && (
          <AppText muted style={styles.center}>
            Saved on this device. Your streak updates when you’re back online.
          </AppText>
        )
      )}
      <View style={styles.actions}>
        <Button label="Back to Today" icon="sunny-outline" onPress={onDone} />
        {onReadSummary && (
          <Button
            label="Read the full summary"
            variant="secondary"
            icon="document-text-outline"
            onPress={onReadSummary}
          />
        )}
        <Button
          label="Explore more in Discover"
          variant="ghost"
          icon="compass-outline"
          onPress={onDiscover}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg, paddingTop: spacing.lg },
  stats: { flexDirection: 'row', gap: spacing.sm },
  center: { textAlign: 'center' },
  actions: { gap: spacing.sm },
});
