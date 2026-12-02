// T069: add a saved item to (or remove it from) any number of collections (US4 scenario 3).
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Chip, spacing } from '@/components';

import type { StashCollection, StashItem } from '../api';
import { setInCollection } from '../store';

export function CollectionPicker({
  item,
  collections,
}: {
  item: StashItem;
  collections: StashCollection[];
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState(false);

  if (collections.length === 0) {
    return <AppText muted>Create a collection first, under Collections above.</AppText>;
  }

  const toggle = async (c: StashCollection) => {
    setBusy(c.id);
    setError(false);
    try {
      await setInCollection(c.id, item.saved_item_id, !item.collection_ids.includes(c.id));
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  };

  return (
    <View style={styles.root}>
      <AppText variant="caption" muted>
        Add to collections
      </AppText>
      <View style={styles.chips}>
        {collections.map((c) => (
          <Chip
            key={c.id}
            label={c.name}
            selected={item.collection_ids.includes(c.id)}
            disabled={busy !== null}
            onPress={() => void toggle(c)}
          />
        ))}
      </View>
      {error && (
        <AppText accessibilityRole="alert">
          That didn’t work. Check your connection and try again.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.xs },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
