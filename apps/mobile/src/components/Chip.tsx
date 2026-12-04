import { StyleSheet } from 'react-native';

import { AppText } from './AppText';
import { PressableScale } from './PressableScale';
import { MIN_TOUCH_TARGET, radius, spacing, useTheme } from './theme';

export interface ChipProps {
  label: string;
  selected?: boolean;
  disabled?: boolean;
  onPress?: () => void;
}

/** Selectable chip (goal selection, filters). Exposed to screen readers as a checkbox. */
export function Chip({ label, selected = false, disabled, onPress }: ChipProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      haptic="select"
      scaleTo={0.95}
      style={[
        styles.base,
        {
          backgroundColor: selected ? colors.chipSelected : colors.surface,
          borderColor: selected ? colors.chipSelected : colors.hairline,
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <AppText variant="label" style={{ color: selected ? colors.onChipSelected : colors.text }}>
        {label}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET - 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
