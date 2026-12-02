import { Text, type TextProps } from 'react-native';

import { MAX_FONT_SCALE, typography, useTheme, type TypographyVariant } from './theme';

export interface AppTextProps extends TextProps {
  variant?: TypographyVariant;
  muted?: boolean;
}

/** Text that follows the type scale, the color scheme and system font scaling (FR-054). */
export function AppText({ variant = 'body', muted, style, ...rest }: AppTextProps) {
  const { colors } = useTheme();
  return (
    <Text
      allowFontScaling
      maxFontSizeMultiplier={MAX_FONT_SCALE}
      accessibilityRole={variant === 'display' || variant === 'title' ? 'header' : undefined}
      style={[typography[variant], { color: muted ? colors.textMuted : colors.text }, style]}
      {...rest}
    />
  );
}
