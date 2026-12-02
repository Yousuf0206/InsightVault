// T058: swipeable idea-card viewer. Horizontal paging list; Previous/Next buttons give the same
// navigation to screen-reader and switch users (FR-054).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

type ViewToken = { index?: number | null };

import { AppText, Button, Card, spacing } from '@/components';

export interface IdeaCard {
  id?: string;
  title: string;
  body: string;
}

interface Props {
  cards: readonly IdeaCard[];
  initialIndex?: number;
  onIndexChange?: (index: number) => void;
  /** Called when the user moves past the last card. */
  onDone: () => void;
  doneLabel?: string;
  /** Extra controls under a card, e.g. its Save button. */
  renderCardFooter?: (card: IdeaCard, index: number) => ReactNode;
}

export function IdeaCards({
  cards,
  initialIndex = 0,
  onIndexChange,
  onDone,
  doneLabel = 'Continue',
  renderCardFooter,
}: Props) {
  const { width } = useWindowDimensions();
  const pageWidth = width - spacing.lg * 2;
  const list = useRef<FlatList<IdeaCard>>(null);
  const [index, setIndex] = useState(Math.min(initialIndex, cards.length - 1));
  // Refs so rapid taps and the (stable) viewability callback always see the latest values.
  const current = useRef(index);
  /** Card a Previous/Next scroll is heading to; cards passed on the way are ignored. */
  const target = useRef<number | null>(index > 0 ? index : null);
  const report = useRef(onIndexChange);
  useEffect(() => {
    report.current = onIndexChange;
  }, [onIndexChange]);

  const select = (i: number) => {
    if (i === current.current) return;
    current.current = i;
    setIndex(i);
    report.current?.(i);
  };

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(cards.length - 1, i));
    target.current = next;
    select(next);
    try {
      list.current?.scrollToIndex({ index: next, animated: true });
    } catch {
      // Not laid out yet; initialScrollIndex / the next layout will place it.
    }
  };

  // FlatList needs a stable onViewableItemsChanged.
  const [onViewable] = useState(() => ({ viewableItems }: { viewableItems: ViewToken[] }) => {
    const seen = viewableItems[0]?.index;
    if (typeof seen !== 'number') return;
    if (target.current !== null) {
      if (seen !== target.current) return; // still scrolling (or initial scroll pending)
      target.current = null;
    }
    select(seen); // a swipe
  });

  const last = index === cards.length - 1;

  return (
    <View style={styles.root}>
      <AppText variant="caption" muted accessibilityLiveRegion="polite">
        Card {index + 1} of {cards.length}
      </AppText>
      <FlatList
        ref={list}
        data={cards}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        initialScrollIndex={index}
        getItemLayout={(_, i) => ({ length: pageWidth, offset: pageWidth * i, index: i })}
        keyExtractor={(_, i) => String(i)}
        onViewableItemsChanged={onViewable}
        viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
        renderItem={({ item, index: i }) => (
          <View style={{ width: pageWidth }}>
            <Card style={styles.card}>
              <AppText variant="heading">{item.title}</AppText>
              <AppText>{item.body}</AppText>
              {renderCardFooter?.(item, i)}
            </Card>
          </View>
        )}
      />
      <View style={styles.nav}>
        <Button
          label="Previous"
          variant="secondary"
          onPress={() => goTo(index - 1)}
          disabled={index === 0}
          style={styles.navBtn}
        />
        {last ? (
          <Button label={doneLabel} onPress={onDone} style={styles.navBtn} />
        ) : (
          <Button label="Next" onPress={() => goTo(index + 1)} style={styles.navBtn} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  card: { minHeight: 260, marginRight: 0 },
  nav: { flexDirection: 'row', gap: spacing.sm },
  navBtn: { flex: 1 },
});
