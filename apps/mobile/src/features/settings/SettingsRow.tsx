import { StyleSheet, View } from 'react-native';

import {
  AppText,
  Icon,
  type IconName,
  MIN_TOUCH_TARGET,
  PressableScale,
  radius,
  spacing,
  useTheme,
} from '@/components';

interface SettingsRowProps {
  label: string;
  detail?: string;
  onPress: () => void;
  /** Read by screen readers after the label, e.g. "Opens the App Store". */
  hint?: string;
  icon?: IconName;
  /** Tints the icon; 'danger' for destructive rows. */
  tone?: 'primary' | 'danger' | 'success' | 'streak';
}

/** One tappable row in a Settings list. */
export function SettingsRow({
  label,
  detail,
  onPress,
  hint,
  icon,
  tone = 'primary',
}: SettingsRowProps) {
  const { colors, scheme } = useTheme();
  const tint = {
    primary: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
    danger: { bg: colors.dangerSoft, fg: colors.danger },
    success: { bg: colors.successSoft, fg: colors.success },
    streak: { bg: colors.streakSoft, fg: colors.streak },
  }[tone];
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityHint={hint}
      onPress={onPress}
      scaleTo={0.98}
      style={[
        styles.row,
        { backgroundColor: colors.surface },
        scheme === 'dark'
          ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
          : { boxShadow: colors.shadow },
      ]}
    >
      {icon && (
        <View style={[styles.icon, { backgroundColor: tint.bg }]}>
          <Icon name={icon} size={20} color={tint.fg} />
        </View>
      )}
      <View style={styles.text}>
        <AppText variant="label" style={tone === 'danger' ? { color: colors.danger } : undefined}>
          {label}
        </AppText>
        {detail ? (
          <AppText variant="caption" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      <Icon name="chevron-forward" size={18} color={colors.textMuted} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET + 16,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
});
