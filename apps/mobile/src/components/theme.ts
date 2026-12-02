// T023: design tokens. Text/background pairs are chosen for WCAG AA (≥ 4.5:1 for body text,
// ≥ 3:1 for large text and UI borders) in both light and dark schemes (FR-054).
import { useColorScheme } from 'react-native';

const light = {
  background: '#FFFFFF',
  surface: '#F4F5F8',
  text: '#14161C', // 18.1:1 on background, 16.6:1 on surface
  textMuted: '#4B5160', // 7.9:1 on background, 7.3:1 on surface
  primary: '#1F4FD8', // 6.6:1 with white text
  onPrimary: '#FFFFFF',
  border: '#7A8091', // 3.9:1 on background, 3.6:1 on surface (UI component contrast)
  success: '#13703F',
  danger: '#B3261E',
  chipSelected: '#1F4FD8',
  onChipSelected: '#FFFFFF',
};

const dark: typeof light = {
  background: '#0E1015',
  surface: '#1A1D25',
  text: '#F2F3F7',
  textMuted: '#B4B9C6',
  primary: '#8AA8FF', // 8.3:1 with the dark onPrimary text
  onPrimary: '#0E1015',
  border: '#6B7182', // 3.9:1 on background, 3.5:1 on surface
  success: '#5FD19A',
  danger: '#FF8A80',
  chipSelected: '#8AA8FF',
  onChipSelected: '#0E1015',
};

export type Colors = typeof light;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 20, pill: 999 } as const;

/** Type scale. Sizes are base sizes; system font scaling applies on top (allowFontScaling). */
export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '700' },
  title: { fontSize: 24, lineHeight: 32, fontWeight: '700' },
  heading: { fontSize: 18, lineHeight: 26, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 13, lineHeight: 18, fontWeight: '400' },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Large enough for accessibility, capped so layouts don't break at the largest settings. */
export const MAX_FONT_SCALE = 2;

/** Minimum touch target (iOS HIG 44pt, Android 48dp). */
export const MIN_TOUCH_TARGET = 48;

export function useTheme() {
  const scheme = useColorScheme();
  return { colors: scheme === 'dark' ? dark : light, spacing, radius, typography };
}
