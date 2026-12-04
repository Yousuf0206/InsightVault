// Light haptic feedback. No-ops on web and never throws (feedback is decoration, not behaviour).
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

const safe = (fn: () => Promise<void>) => () => {
  if (Platform.OS === 'web') return;
  fn().catch(() => {});
};

export const haptics = {
  /** Primary buttons and card taps. */
  tap: safe(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** Toggling a chip, switch or option. */
  select: safe(() => Haptics.selectionAsync()),
  /** Finishing a session, correct quiz answer. */
  success: safe(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};

export type HapticKind = keyof typeof haptics;
