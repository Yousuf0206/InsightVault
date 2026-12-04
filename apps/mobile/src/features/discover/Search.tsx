// T079: search with an optional goal filter; an empty result shows suggestions, never a blank
// screen (US6 scenario 2). Results update as the user types (debounced).
import { GOALS, type GoalSlug } from '@insightvault/shared';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import {
  AppText,
  Chip,
  Icon,
  MAX_FONT_SCALE,
  MIN_TOUCH_TARGET,
  radius,
  SCREEN_PADDING,
  spacing,
  typography,
  useTheme,
} from '@/components';

import { searchContent, type SearchResult } from './api';
import { PieceRow } from './PieceRow';

interface Props {
  query: string;
  onQueryChange: (q: string) => void;
  goal: GoalSlug | null;
  onGoalChange: (g: GoalSlug | null) => void;
}

export function SearchBox({ query, onQueryChange }: Pick<Props, 'query' | 'onQueryChange'>) {
  const { colors, scheme } = useTheme();
  return (
    <View
      style={[
        styles.search,
        { backgroundColor: colors.surface },
        scheme === 'dark'
          ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
          : { boxShadow: colors.shadow },
      ]}
    >
      <Icon name="search" size={20} color={colors.textMuted} />
      <TextInput
        accessibilityLabel="Search insights"
        placeholder="Search titles, topics, authors"
        placeholderTextColor={colors.textMuted}
        value={query}
        onChangeText={onQueryChange}
        returnKeyType="search"
        autoCorrect={false}
        clearButtonMode="while-editing"
        maxFontSizeMultiplier={MAX_FONT_SCALE}
        style={[styles.input, typography.body, { color: colors.text }]}
      />
    </View>
  );
}

export function GoalFilter({ goal, onGoalChange }: Pick<Props, 'goal' | 'onGoalChange'>) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      style={styles.bleed}
      accessibilityLabel="Filter by goal"
    >
      <Chip label="All goals" selected={goal === null} onPress={() => onGoalChange(null)} />
      {GOALS.map((g) => (
        <Chip
          key={g.slug}
          label={g.name}
          selected={goal === g.slug}
          onPress={() => onGoalChange(goal === g.slug ? null : g.slug)}
        />
      ))}
    </ScrollView>
  );
}

/** Results for a query and/or goal. */
export function SearchResults({ query, onQueryChange, goal }: Omit<Props, 'onGoalChange'>) {
  const { colors } = useTheme();
  const [result, setResult] = useState<SearchResult | null>(null);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const id = ++seq.current;
    const timer = setTimeout(() => {
      setFailed(false);
      searchContent(query, goal).then(
        (r) => id === seq.current && setResult(r),
        () => id === seq.current && setFailed(true),
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [query, goal]);

  if (failed) {
    return (
      <AppText>Search isn’t available right now. Check your connection and try again.</AppText>
    );
  }
  if (!result) return <ActivityIndicator color={colors.primary} accessibilityLabel="Searching" />;

  if (result.results.length === 0) {
    return (
      <View style={styles.empty} accessibilityLiveRegion="polite">
        <AppText variant="heading">No matches{query ? ` for “${query.trim()}”` : ''}</AppText>
        {result.suggestions.length > 0 && (
          <>
            <AppText muted>Try one of these topics:</AppText>
            <View style={styles.chips}>
              {result.suggestions.map((s) => (
                <Chip key={s} label={s} onPress={() => onQueryChange(s)} />
              ))}
            </View>
          </>
        )}
      </View>
    );
  }

  return (
    <View style={styles.list}>
      <AppText variant="caption" muted accessibilityLiveRegion="polite">
        {result.results.length} {result.results.length === 1 ? 'result' : 'results'}
      </AppText>
      {result.results.map((p) => (
        <PieceRow key={p.id} piece={p} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: MIN_TOUCH_TARGET + 4,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
  },
  input: { flex: 1, minHeight: MIN_TOUCH_TARGET },
  // Let the chip row scroll edge to edge past the screen padding.
  bleed: { marginHorizontal: -SCREEN_PADDING, flexGrow: 0 },
  row: { gap: spacing.sm, paddingHorizontal: SCREEN_PADDING },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  list: { gap: spacing.sm },
  empty: { gap: spacing.sm },
});
