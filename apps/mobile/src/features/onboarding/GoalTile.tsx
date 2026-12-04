// Goal choice in onboarding: icon tile tinted with the goal's color. Exposed as a checkbox.
import { StyleSheet, View } from 'react-native';

import {
  AppText,
  goalIcon,
  goalTint,
  Icon,
  PressableScale,
  radius,
  spacing,
  useTheme,
} from '@/components';

export function GoalTile({
  slug,
  name,
  selected,
  disabled,
  onPress,
}: {
  slug: string;
  name: string;
  selected: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors, scheme } = useTheme();
  const tint = goalTint(slug, scheme);
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityLabel={name}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic="select"
      scaleTo={0.96}
      style={[
        styles.base,
        {
          backgroundColor: selected ? tint.bg : colors.surface,
          borderColor: selected ? tint.fg : colors.hairline,
          opacity: disabled ? 0.45 : 1,
        },
        !selected && scheme === 'light' ? { boxShadow: colors.shadow } : null,
      ]}
    >
      <View style={[styles.icon, { backgroundColor: selected ? tint.fg : tint.bg }]}>
        <Icon name={goalIcon(slug)} size={20} color={selected ? tint.bg : tint.fg} />
      </View>
      <AppText variant="label" style={{ color: selected ? tint.fg : colors.text }}>
        {name}
      </AppText>
      {selected && (
        <View style={[styles.check, { backgroundColor: tint.fg }]}>
          <Icon name="checkmark" size={12} color={tint.bg} />
        </View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    flexBasis: '47%',
    flexGrow: 1,
    minHeight: 104,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
