// Celebration header for finished sessions: a badge that pops in, a title and a line of text.
// Fires one success haptic when shown.
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import { AppText, haptics, Icon, spacing, useTheme } from '@/components';

export function Celebration({ title, subtitle }: { title: string; subtitle?: string }) {
  const { colors } = useTheme();
  useEffect(() => haptics.success(), []);
  return (
    <View style={styles.root}>
      <Animated.View
        entering={ZoomIn.delay(80).springify().damping(12)}
        style={[styles.ring, { backgroundColor: colors.successSoft }]}
      >
        <View style={[styles.badge, { backgroundColor: colors.success }]}>
          <Icon name="checkmark" size={40} color={colors.surface} />
        </View>
      </Animated.View>
      <Animated.View entering={FadeInDown.delay(220).duration(420)} style={styles.text}>
        <AppText variant="display" style={styles.center}>
          {title}
        </AppText>
        {subtitle && (
          <AppText muted style={styles.center}>
            {subtitle}
          </AppText>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: 'center', gap: spacing.lg },
  ring: {
    width: 112,
    height: 112,
    borderRadius: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { gap: spacing.xs, alignItems: 'center' },
  center: { textAlign: 'center' },
});
