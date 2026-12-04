// T047: "Your first insight is ready" with the selected goals and Start Session (US1 scenario 4).
import { GOALS } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText, Button, GradientCard, Icon, Screen, spacing, useTheme } from '@/components';
import { StepHeader } from '@/features/onboarding/StepHeader';
import { dispatch, useOnboarding } from '@/features/onboarding/store';
import { syncOnboarding } from '@/features/onboarding/sync';
import { starterPieceFor } from '@/starter-content';

export default function ReadyScreen() {
  const { colors } = useTheme();
  const { goals } = useOnboarding();
  if (!goals.length) return null;
  const names = goals.map((slug) => GOALS.find((g) => g.slug === slug)?.name ?? slug);
  const piece = starterPieceFor(goals);

  const start = () => {
    dispatch({ type: 'ready', at: new Date().toISOString() });
    void syncOnboarding(); // best effort; retried on next foreground if offline
  };

  return (
    <Screen
      footer={
        <>
          <Button label="Start Session" icon="play" onPress={start} />
          <Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />
        </>
      }
    >
      <StepHeader
        step={4}
        title="Your first insight is ready"
        subtitle={`Selected for: ${names.join(' + ')}`}
      />
      <Animated.View entering={FadeInDown.delay(120).duration(450)}>
        <GradientCard>
          <View style={[styles.badge, { backgroundColor: colors.glass }]}>
            <Icon name="sparkles" size={14} color={colors.onGradient} />
            <AppText variant="overline" style={{ color: colors.onGradient }}>
              Picked for you
            </AppText>
          </View>
          <AppText variant="title" style={{ color: colors.onGradient }}>
            {piece.title}
          </AppText>
          <AppText style={{ color: colors.onGradientMuted }}>{piece.hook}</AppText>
        </GradientCard>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
});
