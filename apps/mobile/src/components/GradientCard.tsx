// Hero card on the brand gradient (Today's session, paywall). Text inside should use
// colors.onGradient / onGradientMuted.
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';

import { radius, spacing, useTheme } from './theme';

export function GradientCard({
  children,
  style,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  return (
    <LinearGradient
      colors={colors.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={[styles.base, { boxShadow: colors.heroShadow }, style]}
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg + 2, padding: spacing.lg, gap: spacing.sm, overflow: 'hidden' },
});
