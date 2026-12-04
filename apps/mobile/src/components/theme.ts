// T023: design tokens — taken from the app icon: coral (#FF5A4E), ink (#111018) and lime
// (#C6FF3D) on a warm off-white, with Inter. Text/background pairs meet WCAG AA (≥ 4.5:1 for body
// text, ≥ 3:1 for large text and UI borders) in both light and dark schemes (FR-054); measured
// ratios are noted. White on coral is only 3.1:1, so text on coral is always ink.
import type { GoalSlug } from '@insightvault/shared';
import { useColorScheme } from 'react-native';

const INK = '#111018';

const light = {
  background: '#FAF7F5',
  surface: '#FFFFFF',
  surfaceMuted: '#F3EEEA',
  text: INK, // 17.7:1 on background
  textMuted: '#5C5866', // 6.5:1 on background, 6.9:1 on surface
  /** Buttons, selected chips, radios, progress. */
  primary: INK,
  onPrimary: '#FFFFFF', // 18.9:1
  /** Brand color as text: overlines, prices, accent icons and rules. */
  accent: '#C2352A', // 5.1:1 on background, 5.5:1 on surface
  primarySoft: '#FFE9E5',
  onPrimarySoft: '#A3271D', // 6.3:1 on primarySoft
  border: '#857F8A', // 3.7:1 on background (UI component contrast)
  hairline: '#ECE6E1', // decorative only
  success: '#3F6B00', // 6.3:1 on surface, 6.0:1 on successSoft
  successSoft: '#EEFFCC',
  danger: '#B3261E',
  dangerSoft: '#FDECEA',
  streak: '#C2410C', // 5.2:1 on surface
  streakSoft: '#FFF1E6',
  chipSelected: INK,
  onChipSelected: '#FFFFFF',
  /** Hero cards: coral. Ink text 5.8–6.8:1 across the gradient. */
  gradient: ['#FF6B5C', '#FF4F45'] as readonly [string, string],
  onGradient: INK,
  onGradientMuted: 'rgba(17,16,24,0.80)',
  /** Translucent pill on the hero gradient. */
  glass: 'rgba(17,16,24,0.10)',
  heroShadow: '0px 12px 28px rgba(255, 90, 78, 0.30)',
  /** Button on the hero gradient. */
  inverse: INK,
  onInverse: '#FFFFFF',
  /** Card elevation. Dark mode uses a hairline border instead. */
  shadow: '0px 6px 20px rgba(17, 16, 24, 0.06)',
  tabBar: '#FFFFFF',
};

const dark: typeof light = {
  background: '#0E0D13',
  surface: '#18171F',
  surfaceMuted: '#22212B',
  text: '#F5F2EE', // 17.3:1 on background
  textMuted: '#ADA8B3', // 7.6:1 on surface
  // Ink buttons would vanish on a dark background: coral with ink text instead (6.8:1).
  primary: '#FF6B5E',
  onPrimary: INK,
  accent: '#FF8A7E', // 8.5:1 on background
  primarySoft: '#3A1D1A',
  onPrimarySoft: '#FFB4AB', // 9.0:1 on primarySoft
  border: '#77727F', // 4.1:1 on background
  hairline: '#2A2833',
  success: '#C6FF3D', // lime, 15:1 on surface
  successSoft: '#24300F',
  danger: '#FF8A80',
  dangerSoft: '#3A1B1D',
  streak: '#FB923C',
  streakSoft: '#36220F',
  chipSelected: '#FF6B5E',
  onChipSelected: INK,
  gradient: ['#FF6B5C', '#F2463C'],
  onGradient: INK,
  onGradientMuted: 'rgba(17,16,24,0.80)',
  glass: 'rgba(17,16,24,0.12)',
  heroShadow: 'none',
  inverse: INK,
  onInverse: '#FFFFFF',
  shadow: 'none',
  tabBar: '#141319',
};

export type Colors = typeof light;

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
/** Horizontal padding of every Screen; full-width rows and pagers bleed by this much. */
export const SCREEN_PADDING = 20;
export const radius = { sm: 8, md: 14, lg: 22, pill: 999 } as const;

/** Inter, loaded in the root layout. Android needs one family per weight (fontWeight is ignored). */
export const fonts = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

/** Type scale. Sizes are base sizes; system font scaling applies on top (allowFontScaling). */
export const typography = {
  display: { fontFamily: fonts.extrabold, fontSize: 34, lineHeight: 40, letterSpacing: -0.8 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, letterSpacing: -0.5 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, lineHeight: 24, letterSpacing: -0.2 },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 20 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
  overline: {
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.9,
    textTransform: 'uppercase',
  },
} as const;

export type TypographyVariant = keyof typeof typography;

/** Each goal gets its own tint for tags and accents. Text colors pass AA on their soft fill. */
const goalTints: Record<GoalSlug, { light: [string, string]; dark: [string, string] }> = {
  productivity: { light: ['#E8F0FF', '#1D4ED8'], dark: ['#1B2A4A', '#93B4FF'] },
  'money-career': { light: ['#E4F7EE', '#047857'], dark: ['#12342A', '#6EE7B7'] },
  confidence: { light: ['#FFF0E3', '#B45309'], dark: ['#3A2814', '#FCC77E'] },
  relationships: { light: ['#FFE8EF', '#BE185D'], dark: ['#3E1A2A', '#F9A8C9'] },
  'health-energy': { light: ['#E6F7F5', '#0F766E'], dark: ['#11332F', '#5EEAD4'] },
  leadership: { light: ['#EEEBFF', '#5B21B6'], dark: ['#2A2250', '#C4B5FD'] },
  'mental-clarity': { light: ['#E6F4FB', '#0369A1'], dark: ['#122E40', '#7DD3FC'] },
  creativity: { light: ['#FCEBFF', '#A21CAF'], dark: ['#36183D', '#F0ABFC'] },
};

export function goalTint(slug: string | undefined, scheme: 'light' | 'dark') {
  const t = goalTints[slug as GoalSlug];
  const [bg, fg] = t
    ? t[scheme]
    : scheme === 'dark'
      ? ['#25284A', '#C9C7FF']
      : ['#ECEBFF', '#3730A3'];
  return { bg, fg };
}

/** Large enough for accessibility, capped so layouts don't break at the largest settings. */
export const MAX_FONT_SCALE = 2;

/** Minimum touch target (iOS HIG 44pt, Android 48dp). */
export const MIN_TOUCH_TARGET = 48;

export function useTheme() {
  const scheme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return {
    colors: scheme === 'dark' ? dark : light,
    scheme,
    spacing,
    radius,
    typography,
  } as const;
}
