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

interface Props {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
  icon?: IconName;
}

/** Large single-choice option (daily time, format). Exposed as a radio button. */
export function OptionCard({ label, description, selected, onPress, icon }: Props) {
  const { colors, scheme } = useTheme();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}. ${description}`}
      onPress={onPress}
      haptic="select"
      scaleTo={0.98}
      style={[
        styles.base,
        {
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          borderColor: selected ? colors.primary : colors.hairline,
        },
        !selected && scheme === 'light' ? { boxShadow: colors.shadow } : null,
      ]}
    >
      {icon && (
        <View
          style={[
            styles.icon,
            { backgroundColor: selected ? colors.primary : colors.surfaceMuted },
          ]}
        >
          <Icon name={icon} size={22} color={selected ? colors.onPrimary : colors.primary} />
        </View>
      )}
      <View style={styles.text}>
        <AppText variant="heading">{label}</AppText>
        <AppText muted>{description}</AppText>
      </View>
      <View
        style={[
          styles.radio,
          {
            borderColor: selected ? colors.primary : colors.border,
            backgroundColor: selected ? colors.primary : 'transparent',
          },
        ]}
      >
        {selected && <Icon name="checkmark" size={14} color={colors.onPrimary} />}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    borderWidth: 1.5,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
