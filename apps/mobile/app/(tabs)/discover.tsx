// T078: Discover — the library grouped by the 8 goals, the user's goals first (US6 scenario 1),
// with search and a goal filter (T079). Premium pieces show a badge and open as a preview for
// free users (T080).
import type { GoalSlug } from '@insightvault/shared';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  AppText,
  Button,
  goalTint,
  Screen,
  ScreenHeader,
  spacing,
  Tag,
  useTheme,
} from '@/components';
import { fetchDiscover, groupByGoal, type PieceCard } from '@/features/discover/api';
import { PieceRow } from '@/features/discover/PieceRow';
import { GoalFilter, SearchBox, SearchResults } from '@/features/discover/Search';

const PREVIEW = 3;

export default function DiscoverScreen() {
  const { colors, scheme } = useTheme();
  const [data, setData] = useState<{ pieces: PieceCard[]; my_goals: GoalSlug[] } | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [goal, setGoal] = useState<GoalSlug | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const load = useCallback(() => {
    setFailed(false);
    fetchDiscover().then(setData, () => setFailed(true));
  }, []);
  useFocusEffect(load);

  const searching = query.trim().length > 0 || goal !== null;

  return (
    <Screen>
      <ScreenHeader overline="Explore the library" title="Discover" />
      <SearchBox query={query} onQueryChange={setQuery} />
      <GoalFilter goal={goal} onGoalChange={setGoal} />

      {searching ? (
        <SearchResults query={query} onQueryChange={setQuery} goal={goal} />
      ) : failed && !data ? (
        <View style={styles.center}>
          <AppText>We couldn’t load the library. Check your connection and try again.</AppText>
          <Button label="Try again" onPress={load} />
        </View>
      ) : !data ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading the library" />
      ) : (
        groupByGoal(data.pieces, data.my_goals).map(({ goal: g, mine, pieces }) => {
          const open = expanded.has(g.slug);
          return (
            <View key={g.slug} style={styles.section}>
              <View style={styles.sectionHead}>
                <View style={[styles.dot, { backgroundColor: goalTint(g.slug, scheme).fg }]} />
                <AppText
                  variant="heading"
                  accessibilityRole="header"
                  accessibilityLabel={`${g.name}${mine ? ', your goal' : ''}`}
                  style={styles.flex}
                >
                  {g.name}
                </AppText>
                {mine && <Tag label="Your goal" tone="primary" icon="star" />}
              </View>
              {pieces.length === 0 ? (
                <AppText muted>New pieces for this goal are on their way.</AppText>
              ) : (
                (open ? pieces : pieces.slice(0, PREVIEW)).map((p) => (
                  <PieceRow key={p.id} piece={p} />
                ))
              )}
              {pieces.length > PREVIEW && (
                <Button
                  label={open ? 'Show less' : `Show all ${pieces.length}`}
                  variant="ghost"
                  accessibilityLabel={`${open ? 'Show less' : 'Show all'} ${g.name}`}
                  onPress={() =>
                    setExpanded((s) => {
                      const next = new Set(s);
                      if (open) next.delete(g.slug);
                      else next.add(g.slug);
                      return next;
                    })
                  }
                />
              )}
            </View>
          );
        })
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { gap: spacing.md },
  section: { gap: spacing.sm + 2, marginTop: spacing.sm },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  flex: { flex: 1 },
});
