// T075: Progress tab — current and longest streak, freezes, insights, sessions and minutes
// (US5 scenario 4, FR-023). All numbers come from the server (get_progress).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import {
  AppText,
  Button,
  Card,
  Icon,
  Screen,
  ScreenHeader,
  StatTile,
  spacing,
  useTheme,
} from '@/components';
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
        <ScreenHeader title="Progress" />
        <View style={styles.center} accessibilityLiveRegion="polite">
          {status === 'error' ? (
            <>
              <AppText style={styles.centerText}>We couldn’t load your progress.</AppText>
              <Button label="Try again" icon="refresh" onPress={() => void loadProgress()} />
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

  const lit = progress.current_streak > 0;

  return (
    <Screen>
      <ScreenHeader overline="Your journey" title="Progress" />
      {stale && (
        <AppText variant="caption" muted>
          You’re offline. Showing your last saved progress.
        </AppText>
      )}

      <Animated.View entering={FadeInDown.duration(420)}>
        <Card
          style={styles.streak}
          accessible
          accessibilityLabel={`${plural(progress.current_streak, 'day', 'days')} streak. Longest streak ${plural(progress.longest_streak, 'day', 'days')}.`}
        >
          <Animated.View
            entering={ZoomIn.delay(150).springify()}
            style={[
              styles.flame,
              { backgroundColor: lit ? colors.streakSoft : colors.surfaceMuted },
            ]}
          >
            <Icon
              name={lit ? 'flame' : 'flame-outline'}
              size={40}
              color={lit ? colors.streak : colors.textMuted}
            />
          </Animated.View>
          <AppText variant="display" style={styles.bigNumber}>
            {progress.current_streak}
          </AppText>
          <AppText variant="label">day streak</AppText>
          <View style={[styles.best, { backgroundColor: colors.surfaceMuted }]}>
            <Icon name="trophy-outline" size={14} color={colors.textMuted} />
            <AppText variant="caption" muted>
              Longest: {plural(progress.longest_streak, 'day', 'days')}
            </AppText>
          </View>
        </Card>
      </Animated.View>

      <StreakNudge progress={progress} onToday={() => router.push('/today')} />

      <Animated.View entering={FadeInDown.delay(100).duration(420)} style={styles.grid}>
        <StatTile
          value={progress.insights}
          label={progress.insights === 1 ? 'insight collected' : 'insights collected'}
          icon="bulb"
        />
        <StatTile
          value={progress.sessions}
          label={progress.sessions === 1 ? 'session completed' : 'sessions completed'}
          icon="checkmark-done"
          tint={{ fg: colors.success, bg: colors.successSoft }}
        />
        <StatTile
          value={progress.minutes}
          label={progress.minutes === 1 ? 'minute learned' : 'minutes learned'}
          icon="time"
          tint={{ fg: colors.streak, bg: colors.streakSoft }}
        />
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(180).duration(420)}>
        <Card
          accessible
          accessibilityLabel={`Streak freezes: ${progress.freezes_available} of ${progress.max_freezes}`}
        >
          <View style={styles.freezeTop}>
            <AppText variant="heading" style={styles.flex}>
              Streak freezes
            </AppText>
            <View style={styles.freezeIcons}>
              {Array.from({ length: progress.max_freezes }, (_, i) => (
                <Icon
                  key={i}
                  name={i < progress.freezes_available ? 'snow' : 'snow-outline'}
                  size={22}
                  color={i < progress.freezes_available ? colors.primary : colors.border}
                />
              ))}
            </View>
          </View>
          <AppText muted>
            You earn a freeze for every 7 days in a row and can hold {progress.max_freezes}. If you
            miss a day, a freeze is used automatically so your streak keeps going.
          </AppText>
        </Card>
      </Animated.View>
    </Screen>
  );
}

function StreakNudge({ progress, onToday }: { progress: Progress; onToday: () => void }) {
  const { colors } = useTheme();
  if (progress.today_completed) {
    return (
      <View style={[styles.doneRow, { backgroundColor: colors.successSoft }]}>
        <Icon name="checkmark-circle" size={20} color={colors.success} />
        <AppText variant="label" style={{ color: colors.success }}>
          Today’s session is done. See you tomorrow.
        </AppText>
      </View>
    );
  }
  return (
    <Card style={styles.nudge}>
      <AppText variant="label">
        {progress.current_streak > 0
          ? 'Finish today’s session to keep your streak going.'
          : 'Finish today’s session to start a streak.'}
      </AppText>
      <Button label="Go to Today" icon="sunny-outline" onPress={onToday} />
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  streak: { alignItems: 'center', paddingVertical: spacing.lg, gap: 4 },
  flame: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  bigNumber: { fontSize: 52, lineHeight: 58 },
  best: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: spacing.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  nudge: { gap: spacing.md },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: 16,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  freezeTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  freezeIcons: { flexDirection: 'row', gap: 4 },
  flex: { flex: 1 },
});
