// T068: Stash tab — saved idea cards and summaries, newest first, filtered by type or
// collection; collections managed here (T069); unpublished items stay with a
// "No longer available" note (T070, FR-022); limit message (T071).
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  Chip,
  Icon,
  Screen,
  SCREEN_PADDING,
  ScreenHeader,
  spacing,
  Tag,
  useTheme,
} from '@/components';
import { OfflineBadge } from '@/features/offline/OfflineBadge';
import { sourceLabel } from '@/features/session/SummaryReader';
import type { StashCollection, StashItem } from '@/features/stash/api';
import { CollectionPicker } from '@/features/stash/collections/CollectionPicker';
import { CollectionsManager } from '@/features/stash/collections/CollectionsManager';
import { LimitNotice } from '@/features/stash/LimitNotice';
import { SaveButton } from '@/features/stash/SaveButton';
import { clearStashError, loadStash, useStash } from '@/features/stash/store';

type Filter = 'all' | 'piece' | 'card' | { collection: string };

export default function StashScreen() {
  const { colors } = useTheme();
  const { status, stash, error } = useStash();
  const [filter, setFilter] = useState<Filter>('all');
  const [managing, setManaging] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadStash();
    }, []),
  );

  if (!stash) {
    return (
      <Screen scroll={false}>
        <ScreenHeader title="Stash" />
        <View style={styles.center} accessibilityLiveRegion="polite">
          {status === 'error' ? (
            <>
              <AppText style={styles.centerText}>We couldn’t load your Stash.</AppText>
              <Button label="Try again" onPress={() => void loadStash()} />
            </>
          ) : (
            <>
              <ActivityIndicator color={colors.primary} />
              <AppText muted>Loading your Stash…</AppText>
            </>
          )}
        </View>
      </Screen>
    );
  }

  const { items, collections, limits } = stash;
  // A deleted collection can't stay selected.
  const active =
    typeof filter === 'object' && !collections.some((c) => c.id === filter.collection)
      ? 'all'
      : filter;
  const shown = items.filter((i) =>
    active === 'all'
      ? true
      : typeof active === 'object'
        ? i.collection_ids.includes(active.collection)
        : i.item_type === active,
  );
  const usage =
    limits.saves_limit === null
      ? `${limits.saves_used} saved`
      : `${limits.saves_used} of ${limits.saves_limit} free saves used`;

  return (
    <Screen>
      <ScreenHeader overline="Saved for later" title="Stash" />
      <View style={styles.usage}>
        <AppText variant="caption" muted>
          {usage}
        </AppText>
        {limits.saves_limit !== null && (
          <View
            style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <View
              style={[
                styles.fill,
                {
                  backgroundColor: colors.primary,
                  width: `${Math.min(100, (limits.saves_used / Math.max(1, limits.saves_limit)) * 100)}%`,
                },
              ]}
            />
          </View>
        )}
      </View>
      <LimitNotice />
      {error && (
        <Card>
          <AppText accessibilityRole="alert">{error}</AppText>
          <Button label="OK" variant="ghost" onPress={clearStashError} />
        </Card>
      )}

      {items.length === 0 ? (
        <Card style={styles.empty}>
          <View style={[styles.emptyIcon, { backgroundColor: colors.primarySoft }]}>
            <Icon name="bookmark-outline" size={28} color={colors.onPrimarySoft} />
          </View>
          <AppText variant="heading">Nothing saved yet</AppText>
          <AppText muted style={styles.centerText}>
            Tap Save on an idea card or a summary and it will be waiting for you here.
          </AppText>
        </Card>
      ) : (
        <>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.bleed}
            contentContainerStyle={styles.chips}
            accessibilityLabel="Filter saved items"
          >
            <Chip label="All" selected={active === 'all'} onPress={() => setFilter('all')} />
            <Chip
              label="Summaries"
              selected={active === 'piece'}
              onPress={() => setFilter('piece')}
            />
            <Chip
              label="Idea cards"
              selected={active === 'card'}
              onPress={() => setFilter('card')}
            />
            {collections.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                selected={typeof active === 'object' && active.collection === c.id}
                onPress={() => setFilter({ collection: c.id })}
              />
            ))}
          </ScrollView>
          {shown.length === 0 && <AppText muted>Nothing here yet.</AppText>}
          {shown.map((item) => (
            <StashRow key={item.saved_item_id} item={item} collections={collections} />
          ))}
        </>
      )}

      <Button
        label={managing ? 'Hide collections' : 'Manage collections'}
        variant="secondary"
        icon="folder-open-outline"
        onPress={() => setManaging((m) => !m)}
      />
      {managing && <CollectionsManager collections={collections} />}
    </Screen>
  );
}

function StashRow({ item, collections }: { item: StashItem; collections: StashCollection[] }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const { piece, card } = item;
  const title = item.item_type === 'card' ? (card?.title ?? piece?.title) : piece?.title;
  const kind = item.item_type === 'card' ? 'Idea card' : 'Summary';
  const detail =
    item.item_type === 'card'
      ? piece
        ? `from ${piece.title}`
        : null
      : piece?.est_minutes
        ? `${piece.est_minutes} min`
        : null;

  return (
    <Card style={styles.row}>
      <View style={styles.kind}>
        <Tag
          label={kind}
          tone={item.item_type === 'card' ? 'streak' : 'primary'}
          icon={item.item_type === 'card' ? 'albums-outline' : 'document-text-outline'}
        />
        {detail && (
          <AppText variant="caption" muted numberOfLines={1} style={styles.flex}>
            {detail}
          </AppText>
        )}
      </View>
      <AppText variant="heading">{title ?? 'Saved item'}</AppText>
      {item.item_type === 'piece' && item.available ? (
        <OfflineBadge pieceId={item.item_id} />
      ) : null}
      {item.available ? (
        <AppText>
          {item.item_type === 'card' ? card?.body : (piece?.one_liner ?? piece?.hook)}
        </AppText>
      ) : (
        <AppText muted>No longer available. It stays here in case you want to remember it.</AppText>
      )}
      {piece && (
        <AppText variant="caption" muted>
          {sourceLabel(piece.source)}
        </AppText>
      )}
      <View style={styles.actions}>
        <SaveButton itemType={item.item_type} itemId={item.item_id} itemLabel={title ?? 'item'} />
        {item.available && item.item_type === 'piece' && piece && (
          <Button
            label="Read"
            variant="ghost"
            accessibilityLabel={`Read ${piece.title}`}
            onPress={() =>
              router.push({ pathname: '/piece/[id]', params: { id: piece.id, mode: 'summary' } })
            }
          />
        )}
        <Button
          label={picking ? 'Done' : 'Collections'}
          variant="ghost"
          accessibilityLabel={`Collections for ${title ?? 'item'}`}
          onPress={() => setPicking((p) => !p)}
        />
      </View>
      {picking && <CollectionPicker item={item} collections={collections} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  centerText: { textAlign: 'center' },
  chips: { gap: spacing.sm, paddingHorizontal: SCREEN_PADDING },
  bleed: { marginHorizontal: -SCREEN_PADDING, flexGrow: 0 },
  usage: { gap: 6 },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  empty: { alignItems: 'center', paddingVertical: spacing.xl },
  emptyIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  kind: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  flex: { flex: 1 },
  row: { gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
});
