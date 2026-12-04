// Small rounded label: goal tags (tinted per goal), "Premium", "Audio", etc.
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { goalTint, radius, spacing, useTheme } from './theme';

export function Tag({
  label,
  goal,
  tone = 'neutral',
  icon,
}: {
  label: string;
  /** Goal slug: tints the tag with that goal's color. */
  goal?: string;
  tone?: 'neutral' | 'primary' | 'success' | 'streak';
  icon?: IconName;
}) {
  const { colors, scheme } = useTheme();
  const { bg, fg } = goal
    ? goalTint(goal, scheme)
    : {
        neutral: { bg: colors.surfaceMuted, fg: colors.textMuted },
        primary: { bg: colors.primarySoft, fg: colors.onPrimarySoft },
        success: { bg: colors.successSoft, fg: colors.success },
        streak: { bg: colors.streakSoft, fg: colors.streak },
      }[tone];
  return (
    <View style={[styles.base, { backgroundColor: bg }]}>
      {icon && <Icon name={icon} size={12} color={fg} />}
      <AppText variant="caption" style={[styles.text, { color: fg }]}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  text: { fontSize: 12, lineHeight: 16 },
});
