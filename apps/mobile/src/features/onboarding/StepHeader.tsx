// Onboarding step header: a segmented progress bar, "Step n of 4", title and subtitle.
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText, spacing, useTheme } from '@/components';

export const ONBOARDING_STEPS = 4;

export function StepHeader({
  step,
  title,
  subtitle,
}: {
  step: number;
  title: string;
  subtitle?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View
        style={styles.bar}
        accessible
        accessibilityLabel={`Step ${step} of ${ONBOARDING_STEPS}`}
      >
        {Array.from({ length: ONBOARDING_STEPS }, (_, i) => (
          <View
            key={i}
            style={[
              styles.segment,
              { backgroundColor: i < step ? colors.primary : colors.surfaceMuted },
            ]}
          />
        ))}
      </View>
      <Animated.View entering={FadeInDown.duration(380)} style={styles.titles}>
        <AppText variant="overline" style={{ color: colors.accent }}>
          Step {step} of {ONBOARDING_STEPS}
        </AppText>
        <AppText variant="title">{title}</AppText>
        {subtitle && (
          <AppText muted accessibilityLiveRegion="polite">
            {subtitle}
          </AppText>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.lg, marginBottom: spacing.sm },
  bar: { flexDirection: 'row', gap: 6 },
  segment: { flex: 1, height: 5, borderRadius: 3 },
  titles: { gap: spacing.xs },
});
