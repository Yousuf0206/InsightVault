import { StyleSheet, TextInput, type TextInputProps } from 'react-native';

import {
  MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  radius,
  spacing,
  typography,
  useTheme,
} from '@/components';

/** Collection name field (1–80 characters, FR-020). */
export function NameInput(props: TextInputProps & { label: string }) {
  const { colors } = useTheme();
  const { label, style, ...rest } = props;
  return (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={colors.textMuted}
      maxLength={80}
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      returnKeyType="done"
      style={[
        styles.input,
        typography.body,
        { color: colors.text, borderColor: colors.border, backgroundColor: colors.background },
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  input: {
    flex: 1,
    minHeight: MIN_TOUCH_TARGET,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
  },
});
