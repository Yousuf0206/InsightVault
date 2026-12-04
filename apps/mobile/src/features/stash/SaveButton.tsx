// T067: Save / Saved toggle for idea cards and summaries, with clear visual confirmation
// (US4 scenarios 1–2). Optimistic: it flips at once and rolls back if the server says no.
import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';

import {
  AppText,
  Icon,
  MIN_TOUCH_TARGET,
  PressableScale,
  radius,
  spacing,
  useTheme,
} from '@/components';

import type { SavedItemType } from './api';
import { ensureStash, isSaved, toggleSave, useStash } from './store';

interface Props {
  itemType: SavedItemType;
  itemId: string;
  /** Read out by screen readers, e.g. the card title. */
  itemLabel: string;
}

export function SaveButton({ itemType, itemId, itemLabel }: Props) {
  const { colors } = useTheme();
  const stash = useStash();
  const saved = isSaved(stash, itemType, itemId);
  const what = itemType === 'card' ? 'card' : 'summary';

  useEffect(ensureStash, []);

  const onPress = async () => {
    const now = await toggleSave(itemType, itemId);
    if (now !== saved)
      AccessibilityInfo.announceForAccessibility(
        now ? 'Saved to your Stash' : 'Removed from your Stash',
      );
  };

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${saved ? 'Remove' : 'Save'} ${what}: ${itemLabel}`}
      accessibilityState={{ selected: saved }}
      testID={`save-${itemType}-${itemId}`}
      onPress={() => void onPress()}
      hitSlop={8}
      haptic="select"
      scaleTo={0.94}
      style={[styles.base, { backgroundColor: saved ? colors.primary : colors.primarySoft }]}
    >
      <Icon
        name={saved ? 'bookmark' : 'bookmark-outline'}
        size={16}
        color={saved ? colors.onPrimary : colors.onPrimarySoft}
      />
      <AppText variant="label" style={{ color: saved ? colors.onPrimary : colors.onPrimarySoft }}>
        {saved ? 'Saved' : 'Save'}
      </AppText>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH_TARGET,
    minWidth: MIN_TOUCH_TARGET * 2,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
});
