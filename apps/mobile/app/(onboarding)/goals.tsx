// T042: Goal Selection. 8 chips, 1–4 selectable; Continue disabled at 0; further chips
// disabled at 4 (spec US1 scenarios 1–2).
import { GOALS, MAX_GOALS } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Chip, Screen, spacing } from '@/components';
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
            disabled={goals.length === 0}
            onPress={() => dispatch({ type: 'confirmGoals' })}
          />
          <Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />
        </>
      }
    >
      <AppText variant="title">What do you want to get better at?</AppText>
      <AppText muted accessibilityLiveRegion="polite">
        Pick up to {MAX_GOALS}. {goals.length} selected.
      </AppText>
      <View style={styles.chips}>
        {GOALS.map((g) => {
          const selected = goals.includes(g.slug);
          return (
            <Chip
              key={g.slug}
              label={g.name}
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
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
