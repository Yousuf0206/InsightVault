import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, MIN_TOUCH_TARGET, radius, spacing, useTheme } from '@/components';

interface SettingsRowProps {
  label: string;
  detail?: string;
  onPress: () => void;
  /** Read by screen readers after the label, e.g. "Opens the App Store". */
  hint?: string;
}

/** One tappable row in a Settings list. */
export function SettingsRow({ label, detail, onPress, hint }: SettingsRowProps) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { backgroundColor: colors.surface, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={styles.text}>
        <AppText variant="label">{label}</AppText>
        {detail ? (
          <AppText variant="caption" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      <AppText muted importantForAccessibility="no" accessibilityElementsHidden>
        ›
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: MIN_TOUCH_TARGET,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  text: { flex: 1, gap: 2 },
});
