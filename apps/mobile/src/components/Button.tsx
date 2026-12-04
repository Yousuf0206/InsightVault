import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PressableScale, type PressableScaleProps } from './PressableScale';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from './theme';

export interface ButtonProps extends Omit<PressableScaleProps, 'children'> {
  label: string;
  /** primary: filled; secondary: soft tint; ghost: text only; inverse: for the hero gradient. */
  variant?: 'primary' | 'secondary' | 'ghost' | 'inverse';
  icon?: IconName;
  loading?: boolean;
}

export function Button({
  label,
  variant = 'primary',
  icon,
  loading,
  disabled,
  style,
  haptic,
  ...rest
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;
  // Forward arrows read better after the label.
  const trailing = icon === 'arrow-forward';
  const palette = {
    primary: { bg: colors.primary, fg: colors.onPrimary },
    secondary: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
    ghost: { bg: 'transparent', fg: colors.primary },
    inverse: { bg: colors.inverse, fg: colors.onInverse },
  }[variant];

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!isDisabled, busy: !!loading }}
      disabled={isDisabled}
      haptic={haptic ?? (variant === 'primary' || variant === 'inverse' ? 'tap' : undefined)}
      style={[
        styles.base,
        variant === 'ghost' && styles.ghost,
        { backgroundColor: palette.bg, opacity: isDisabled ? 0.5 : 1 },
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator color={palette.fg} />
      ) : (
        <View style={styles.row}>
          {icon && !trailing && <Icon name={icon} size={18} color={palette.fg} />}
          <AppText variant="label" style={{ color: palette.fg }}>
            {label}
          </AppText>
          {icon && trailing && <Icon name={icon} size={18} color={palette.fg} />}
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghost: { minHeight: MIN_TOUCH_TARGET, paddingHorizontal: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
