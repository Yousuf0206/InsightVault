// T071: non-blocking limit message for free and lapsed users (US4 scenarios 4–6, FR-021).
// It explains the limit, says nothing was removed, and links to Premium info.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing } from '@/components';

import { dismissLimit, useStash } from './store';

export function LimitNotice() {
  const router = useRouter();
  const { limit } = useStash();
  if (!limit) return null;

  const { kind, limits } = limit;
  const message =
    kind === 'saves'
      ? `You’ve used all ${limits.saves_limit} free saves. Everything you’ve saved stays in your Stash. Remove an item to save something new, or get unlimited saves with Premium.`
      : `Free includes ${limits.collections_limit} collection, and you have ${limits.collections_used}. Your collections stay as they are. Premium gives you unlimited collections.`;

  return (
    <Card style={styles.root} accessibilityLiveRegion="polite" accessibilityRole="alert">
      <AppText variant="heading">
        {kind === 'saves' ? 'Save limit reached' : 'Collection limit reached'}
      </AppText>
      <AppText>{message}</AppText>
      <View style={styles.actions}>
        <Button
          label="See Premium"
          variant="secondary"
          icon="diamond-outline"
          onPress={() => {
            dismissLimit();
            router.push('/paywall?source=stash_limit');
          }}
        />
        <Button label="OK" variant="ghost" onPress={dismissLimit} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
});
