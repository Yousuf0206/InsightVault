// T042: Goal Selection. 8 goal tiles, 1–4 selectable; Continue disabled at 0; further tiles
// disabled at 4 (spec US1 scenarios 1–2).
import { GOALS, MAX_GOALS } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';

import { Button, Screen, spacing } from '@/components';
import { GoalTile } from '@/features/onboarding/GoalTile';
import { StepHeader } from '@/features/onboarding/StepHeader';
import { dispatch, useOnboarding } from '@/features/onboarding/store';

export default function GoalsScreen() {
  const { goals } = useOnboarding();
  const full = goals.length >= MAX_GOALS;

  return (
    <Screen
      footer={
        <>
          <Button
            label="Continue"
            icon="arrow-forward"
            disabled={goals.length === 0}
            onPress={() => dispatch({ type: 'confirmGoals' })}
          />
          <Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />
        </>
      }
    >
      <StepHeader
        step={1}
        title="What do you want to get better at?"
        subtitle={`Pick up to ${MAX_GOALS}. ${goals.length} selected.`}
      />
      <View style={styles.grid}>
        {GOALS.map((g) => {
          const selected = goals.includes(g.slug);
          return (
            <GoalTile
              key={g.slug}
              slug={g.slug}
              name={g.name}
              selected={selected}
              disabled={full && !selected}
              onPress={() => dispatch({ type: 'toggleGoal', goal: g.slug })}
            />
          );
        })}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm + 2 },
});
