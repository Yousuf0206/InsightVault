import { Pressable, StyleSheet } from 'react-native';

import { AppText, MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/components';

interface Props {
  label: string;
  description: string;
  selected: boolean;
  onPress: () => void;
}

/** Large single-choice option (daily time, format). Exposed as a radio button. */
export function OptionCard({ label, description, selected, onPress }: Props) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={`${label}. ${description}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: colors.surface,
          borderColor: selected ? colors.primary : colors.border,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <AppText variant="heading">{label}</AppText>
      <AppText muted>{description}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 2,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.xs,
  },
});
