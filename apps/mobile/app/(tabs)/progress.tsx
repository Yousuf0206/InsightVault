// T075: Progress tab — current and longest streak, freezes, insights, sessions and minutes
// (US5 scenario 4, FR-023). All numbers come from the server (get_progress).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing, useTheme } from '@/components';
import { loadProgress, useProgress, type Progress } from '@/features/progress/store';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function ProgressScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { status, progress, stale } = useProgress();

  useFocusEffect(
    useCallback(() => {
      void loadProgress();
    }, []),
  );

  if (!progress) {
    return (
      <Screen scroll={false}>
        <View style={styles.center} accessibilityLiveRegion="polite">
          {status === 'error' ? (
            <>
              <AppText style={styles.centerText}>We couldn’t load your progress.</AppText>
              <Button label="Try again" onPress={() => void loadProgress()} />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} />
              <AppText muted>Loading your progress…</AppText>
            </>
          )}
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppText variant="title">Progress</AppText>
      {stale && (
        <AppText variant="caption" muted>
          You’re offline. Showing your last saved progress.
        </AppText>
      )}

      <Card
        style={styles.streak}
        accessible
        accessibilityLabel={`${plural(progress.current_streak, 'day', 'days')} streak. Longest streak ${plural(progress.longest_streak, 'day', 'days')}.`}
      >
        <AppText variant="display">{progress.current_streak}</AppText>
        <AppText variant="label">day streak</AppText>
        <AppText variant="caption" muted>
          Longest: {plural(progress.longest_streak, 'day', 'days')}
        </AppText>
      </Card>

      <StreakNudge progress={progress} onToday={() => router.push('/today')} />

      <Card
        accessible
        accessibilityLabel={`Streak freezes: ${progress.freezes_available} of ${progress.max_freezes}`}
      >
        <AppText variant="heading">
          Streak freezes: {progress.freezes_available} of {progress.max_freezes}
        </AppText>
        <AppText muted>
          You earn a freeze for every 7 days in a row and can hold {progress.max_freezes}. If you
          miss a day, a freeze is used automatically so your streak keeps going.
        </AppText>
      </Card>

      <View style={styles.grid}>
        <Stat
          value={progress.insights}
          label={progress.insights === 1 ? 'insight collected' : 'insights collected'}
        />
        <Stat
          value={progress.sessions}
          label={progress.sessions === 1 ? 'session completed' : 'sessions completed'}
        />
        <Stat
          value={progress.minutes}
          label={progress.minutes === 1 ? 'minute learned' : 'minutes learned'}
        />
      </View>
    </Screen>
  );
}

function StreakNudge({ progress, onToday }: { progress: Progress; onToday: () => void }) {
  if (progress.today_completed) {
    return <AppText muted>Today’s session is done. See you tomorrow.</AppText>;
  }
  return (
    <Card style={styles.nudge}>
      <AppText>
        {progress.current_streak > 0
          ? 'Finish today’s session to keep your streak going.'
          : 'Finish today’s session to start a streak.'}
      </AppText>
      <Button label="Go to Today" variant="secondary" onPress={onToday} />
    </Card>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <Card style={styles.stat} accessible accessibilityLabel={`${value} ${label}`}>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  streak: { alignItems: 'center' },
  nudge: { gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: { flexGrow: 1, flexBasis: 140, alignItems: 'center' },
});
