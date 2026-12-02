// T069: create, rename and delete collections (FR-020). Creating is limited for free users
// (create_collection reports the limit; LimitNotice explains it). Deleting a collection never
// deletes the saved items in it.
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, spacing } from '@/components';

import type { StashCollection } from '../api';
import { createCollection, deleteCollection, renameCollection } from '../store';
import { NameInput } from './NameInput';

export function CollectionsManager({ collections }: { collections: StashCollection[] }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch {
      setError('That didn’t work. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const create = () =>
    run(async () => {
      if ((await createCollection(name)) !== null) setName('');
    });

  return (
    <Card style={styles.root}>
      <AppText variant="heading">Collections</AppText>
      {collections.length === 0 && (
        <AppText muted>Group saved ideas, for example “Work” or “Try this week”.</AppText>
      )}
      {collections.map((c) => (
        <CollectionRow key={c.id} collection={c} busy={busy} run={run} />
      ))}
      <View style={styles.row}>
        <NameInput
          label="New collection name"
          value={name}
          onChangeText={setName}
          onSubmitEditing={() => name.trim() && void create()}
        />
        <Button label="Create" disabled={!name.trim() || busy} onPress={() => void create()} />
      </View>
      {error && <AppText accessibilityRole="alert">{error}</AppText>}
    </Card>
  );
}

function CollectionRow({
  collection,
  busy,
  run,
}: {
  collection: StashCollection;
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [mode, setMode] = useState<'view' | 'rename' | 'confirmDelete'>('view');
  const [name, setName] = useState(collection.name);
  const count = `${collection.item_count} ${collection.item_count === 1 ? 'item' : 'items'}`;

  if (mode === 'rename') {
    const save = () => run(() => renameCollection(collection.id, name)).then(() => setMode('view'));
    return (
      <View style={styles.row}>
        <NameInput
          label={`Rename ${collection.name}`}
          value={name}
          onChangeText={setName}
          autoFocus
          onSubmitEditing={() => name.trim() && void save()}
        />
        <Button label="Save" disabled={!name.trim() || busy} onPress={() => void save()} />
        <Button label="Cancel" variant="ghost" onPress={() => setMode('view')} />
      </View>
    );
  }

  if (mode === 'confirmDelete') {
    return (
      <View style={styles.block}>
        <AppText>
          Delete “{collection.name}”? The {count} in it{' '}
          {collection.item_count === 1 ? 'stays' : 'stay'} in your Stash.
        </AppText>
        <View style={styles.row}>
          <Button
            label="Delete collection"
            variant="secondary"
            disabled={busy}
            onPress={() => void run(() => deleteCollection(collection.id))}
          />
          <Button label="Cancel" variant="ghost" onPress={() => setMode('view')} />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      <View style={styles.name}>
        <AppText variant="label">{collection.name}</AppText>
        <AppText variant="caption" muted>
          {count}
        </AppText>
      </View>
      <Button
        label="Rename"
        variant="ghost"
        accessibilityLabel={`Rename ${collection.name}`}
        onPress={() => {
          setName(collection.name);
          setMode('rename');
        }}
      />
      <Button
        label="Delete"
        variant="ghost"
        accessibilityLabel={`Delete ${collection.name}`}
        onPress={() => setMode('confirmDelete')}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  block: { gap: spacing.sm },
  name: { flex: 1, minWidth: 120 },
});
