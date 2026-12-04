import { StyleSheet, View, type ViewProps } from 'react-native';

import { radius, spacing, useTheme } from './theme';

/** Raised white card in light mode; hairline-bordered surface in dark mode. */
export function Card({ style, ...rest }: ViewProps) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.base,
        { backgroundColor: colors.surface },
        scheme === 'dark'
          ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
          : { boxShadow: colors.shadow },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  base: { borderRadius: radius.lg, padding: spacing.md + 4, gap: spacing.sm },
});
