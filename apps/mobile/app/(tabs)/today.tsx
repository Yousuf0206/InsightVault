// T056: Today tab — session card (title, goals, session type, duration, format, fallback
// message), with Start / Resume / Completed states (US2 scenarios 1, 5, 8).
import { FORMAT_OPTIONS, GOALS } from '@insightvault/shared';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing, useTheme } from '@/components';
import { Sentry } from '@/services/sentry';
import { useOnboarding } from '@/features/onboarding/store';
import { TrialBanner } from '@/features/purchases/TrialBanner';
import { normalizePosition, START } from '@/features/session/SessionFlow';
import { FALLBACK_MESSAGES, sessionLengthLabel } from '@/features/session/SessionHeader';
import { loadToday, useToday } from '@/features/today/store';

export default function TodayScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const today = useToday();
  const { format, goals } = useOnboarding();

  useFocusEffect(
    useCallback(() => {
      void loadToday();
    }, []),
  );

  const session = today.session;

  if (!session) {
    if (today.status === 'error' && today.error) {
      const message =
        today.error.kind === 'offline'
          ? 'You’re offline. Connect to the internet to get today’s session.'
          : today.error.kind === 'no_content'
            ? 'New insights are on their way. Check back soon.'
            : 'We couldn’t load today’s session.';
      return (
        <Screen scroll={false}>
          <View style={styles.center}>
            <AppText style={styles.text}>{message}</AppText>
            <Button label="Try again" onPress={() => void loadToday()} />
          </View>
        </Screen>
      );
    }
    return (
      <Screen scroll={false}>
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

  return (
    <Screen>
      {/* T112: Today session shown (target < 2 s). */}
      <Sentry.TimeToFullDisplay ready />
      <AppText variant="title">Today’s session</AppText>
      <TrialBanner />
      {today.fromCache && today.error?.kind === 'offline' && (
        <AppText variant="caption" muted>
          You’re offline. Showing your saved session.
        </AppText>
      )}

      <Card style={styles.card}>
        <AppText variant="caption" muted>
          {sessionLengthLabel(session.session_type, piece.estMinutes)} · {formatLabel}
        </AppText>
        <AppText variant="heading">{piece.title}</AppText>
        {tagNames.length > 0 && (
          <AppText variant="caption" muted>
            {tagNames.join(' · ')}
          </AppText>
        )}
        <AppText>{piece.hook}</AppText>
        {session.fallback_reason && FALLBACK_MESSAGES[session.fallback_reason] && (
          <AppText variant="caption">{FALLBACK_MESSAGES[session.fallback_reason]}</AppText>
        )}

        {session.completed_at ? (
          <View style={styles.done}>
            <AppText variant="label" style={{ color: colors.success }}>
              ✓ Done for today
            </AppText>
            {today.completion && (
              <AppText muted>
                {today.completion.streak}-day streak · {today.completion.insights_collected}{' '}
                insights collected
              </AppText>
            )}
            <Button label="Explore more in Discover" onPress={() => router.push('/discover')} />
            <Button label="Open again" variant="ghost" onPress={open} />
          </View>
        ) : (
          <Button label={inProgress ? 'Resume' : 'Start'} onPress={open} />
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  text: { textAlign: 'center' },
  card: { gap: spacing.sm },
  done: { gap: spacing.sm },
});
