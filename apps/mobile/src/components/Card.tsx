import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, spacing, useTheme } from './theme';

export function Card({ style, ...rest }: ViewProps) {
  const { colors } = useTheme();
  return <View style={[styles.base, { backgroundColor: colors.surface }, style]} {...rest} />;
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
});
