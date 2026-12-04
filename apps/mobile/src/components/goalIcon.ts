import type { IconName } from './Icon';

/** One icon per goal, used with goalTint() for goal tiles and section headers. */
const ICONS: Record<string, IconName> = {
  productivity: 'flash',
  'money-career': 'trending-up',
  confidence: 'shield-checkmark',
  relationships: 'heart',
  'health-energy': 'leaf',
  leadership: 'people',
  'mental-clarity': 'flower',
  creativity: 'color-palette',
};

export const goalIcon = (slug: string): IconName => ICONS[slug] ?? 'sparkles';
