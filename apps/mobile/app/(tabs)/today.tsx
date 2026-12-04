// T056: Today tab — session card (title, goals, session type, duration, format, fallback
// message), with Start / Resume / Completed states (US2 scenarios 1, 5, 8).
import { FORMAT_OPTIONS, GOALS } from '@insightvault/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import {
  AppText,
  Button,
  Card,
  GradientCard,
  Icon,
  Screen,
  ScreenHeader,
  StatTile,
  spacing,
  useTheme,
} from '@/components';
import { Sentry } from '@/services/sentry';
import { useOnboarding } from '@/features/onboarding/store';
import { loadProgress, useProgress } from '@/features/progress/store';
import { TrialBanner } from '@/features/purchases/TrialBanner';
import { normalizePosition, START } from '@/features/session/SessionFlow';
import { FALLBACK_MESSAGES, sessionLengthLabel } from '@/features/session/SessionHeader';
import { loadToday, useToday } from '@/features/today/store';

function greeting(now = new Date()) {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const today = useToday();
  const { progress } = useProgress();
  const { format, goals } = useOnboarding();

  useFocusEffect(
    useCallback(() => {
      void loadToday();
      void loadProgress();
    }, []),
  );

  const session = today.session;

  if (!session) {
    if (today.status === 'error' && today.error) {
      const offline = today.error.kind === 'offline';
      const message = offline
        ? 'You’re offline. Connect to the internet to get today’s session.'
        : today.error.kind === 'no_content'
          ? 'New insights are on their way. Check back soon.'
          : 'We couldn’t load today’s session.';
      return (
        <Screen scroll={false}>
          <ScreenHeader overline={greeting()} title="Today" />
          <View style={styles.center}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
              <Icon
                name={offline ? 'cloud-offline-outline' : 'sparkles-outline'}
                size={28}
                color={colors.onPrimarySoft}
              />
            </View>
            <AppText style={styles.text}>{message}</AppText>
            <Button label="Try again" icon="refresh" onPress={() => void loadToday()} />
          </View>
        </Screen>
      );
    }
    return (
      <Screen scroll={false}>
        <ScreenHeader overline={greeting()} title="Today" />
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <AppText muted>Preparing today’s session…</AppText>
        </View>
      </Screen>
    );
  }

  const { piece } = session;
  const tagNames = piece.goals
    .filter((g) => goals.includes(g.slug))
    .map((g) => GOALS.find((x) => x.slug === g.slug)?.name ?? g.slug);
  const formatLabel = FORMAT_OPTIONS.find((f) => f.value === format)?.label ?? 'Reading';
  const position = normalizePosition(session.resume_position, session.session_type);
  const inProgress = position.stage !== START.stage || position.index !== START.index;
  const open = () => router.push({ pathname: '/piece/[id]', params: { id: piece.id } });
  const done = !!session.completed_at;
  const streak = today.completion?.streak ?? progress?.current_streak ?? 0;
  const insights = today.completion?.insights_collected ?? progress?.insights;

  return (
    <Screen>
      {/* T112: Today session shown (target < 2 s). */}
      <Sentry.TimeToFullDisplay ready />
      <ScreenHeader overline={greeting()} title="Today" />
      <TrialBanner />
      {today.fromCache && today.error?.kind === 'offline' && (
        <AppText variant="caption" muted>
          You’re offline. Showing your saved session.
        </AppText>
      )}

      <Animated.View entering={FadeInDown.duration(420)}>
        <GradientCard>
          <View style={styles.heroTop}>
            <AppText variant="overline" style={{ color: colors.onGradientMuted }}>
              {done ? 'Done for today' : 'Today’s session'}
            </AppText>
            <View style={[styles.glassPill, { backgroundColor: colors.glass }]}>
              <Icon name="time-outline" size={13} color={colors.onGradient} />
              <AppText variant="caption" style={{ color: colors.onGradient }}>
                {sessionLengthLabel(session.session_type, piece.estMinutes)} · {formatLabel}
              </AppText>
            </View>
          </View>

          <AppText variant="title" style={{ color: colors.onGradient }}>
            {piece.title}
          </AppText>
          {tagNames.length > 0 && (
            <View style={styles.tags}>
              {tagNames.map((t) => (
                <View key={t} style={[styles.glassPill, { backgroundColor: colors.glass }]}>
                  <AppText variant="caption" style={{ color: colors.onGradient }}>
                    {t}
                  </AppText>
                </View>
              ))}
            </View>
          )}
          <AppText style={{ color: colors.onGradientMuted }} numberOfLines={4}>
            {piece.hook}
          </AppText>
          {session.fallback_reason && FALLBACK_MESSAGES[session.fallback_reason] && (
            <AppText variant="caption" style={{ color: colors.onGradientMuted }}>
              {FALLBACK_MESSAGES[session.fallback_reason]}
            </AppText>
          )}

          <View style={styles.heroAction}>
            {done ? (
              <Button label="Open again" variant="inverse" icon="book-outline" onPress={open} />
            ) : (
              <Button
                label={inProgress ? 'Resume session' : 'Start session'}
                variant="inverse"
                icon={inProgress ? 'play-forward' : 'play'}
                onPress={open}
              />
            )}
          </View>
        </GradientCard>
      </Animated.View>

      <Animated.View entering={FadeInDown.delay(120).duration(420)} style={styles.stats}>
        <StatTile
          value={streak}
          label="day streak"
          icon="flame"
          tint={{ fg: colors.streak, bg: colors.streakSoft }}
        />
        {insights !== undefined && (
          <StatTile
            value={insights}
            label={insights === 1 ? 'insight collected' : 'insights collected'}
            icon="bulb"
          />
        )}
      </Animated.View>

      {done && (
        <Animated.View entering={FadeInDown.delay(200).duration(420)}>
          <Card style={styles.next}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.successSoft }]}>
              <Icon name="checkmark-circle" size={26} color={colors.success} />
            </View>
            <AppText variant="heading">Nice work. See you tomorrow.</AppText>
            <AppText muted>Want more? The library has pieces for every goal.</AppText>
            <Button
              label="Explore Discover"
              variant="secondary"
              icon="compass-outline"
              onPress={() => router.push('/discover')}
            />
          </Card>
        </Animated.View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  text: { textAlign: 'center' },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  glassPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  heroAction: { marginTop: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.sm },
  next: { alignItems: 'flex-start' },
});
