// T058: swipeable idea-card viewer. Horizontal paging list; Previous/Next buttons give the same
// navigation to screen-reader and switch users (FR-054).
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { FlatList, StyleSheet, useWindowDimensions, View } from 'react-native';

type ViewToken = { index?: number | null };

import {
  AppText,
  Button,
  Card,
  Icon,
  radius,
  SCREEN_PADDING,
  spacing,
  useTheme,
} from '@/components';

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
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const pageWidth = width - SCREEN_PADDING * 2;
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
      <View style={styles.progress}>
        <AppText variant="label" muted accessibilityLiveRegion="polite">
          Card {index + 1} of {cards.length}
        </AppText>
        <View
          style={styles.dots}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
        >
          {cards.map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === index
                  ? { backgroundColor: colors.primary, width: 18 }
                  : { backgroundColor: i < index ? colors.primary : colors.surfaceMuted },
              ]}
            />
          ))}
        </View>
      </View>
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
              <View style={[styles.badge, { backgroundColor: colors.primarySoft }]}>
                <Icon name="bulb" size={18} color={colors.onPrimarySoft} />
              </View>
              <AppText variant="title" style={styles.cardTitle}>
                {item.title}
              </AppText>
              <AppText style={styles.cardBody}>{item.body}</AppText>
              <View style={styles.flex} />
              {renderCardFooter?.(item, i)}
            </Card>
          </View>
        )}
      />
      <View style={styles.nav}>
        <Button
          label="Previous"
          icon="arrow-back"
          variant="secondary"
          onPress={() => goTo(index - 1)}
          disabled={index === 0}
          style={styles.navBtn}
        />
        {last ? (
          <Button label={doneLabel} onPress={onDone} style={styles.navBtn} />
        ) : (
          <Button
            label="Next"
            icon="arrow-forward"
            onPress={() => goTo(index + 1)}
            style={styles.navBtn}
          />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  dots: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  card: { minHeight: 300, gap: spacing.md, padding: spacing.lg },
  badge: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 22, lineHeight: 28 },
  cardBody: { fontSize: 17, lineHeight: 26 },
  flex: { flex: 1 },
  nav: { flexDirection: 'row', gap: spacing.sm },
  navBtn: { flex: 1 },
});
