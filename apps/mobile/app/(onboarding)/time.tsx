// T043: Daily Time (5 / 10 / 15 minutes). Descriptions follow the session-sizing rule (FR-006).
import type { DailyMinutes } from '@insightvault/shared';
import { View } from 'react-native';

import { AppText, Button, Screen, spacing } from '@/components';
import { OptionCard } from '@/features/onboarding/OptionCard';
import { dispatch, useOnboarding } from '@/features/onboarding/store';

const OPTIONS: { minutes: DailyMinutes; description: string }[] = [
  { minutes: 5, description: 'The key ideas as cards, then a quick quiz' },
  { minutes: 10, description: 'A short summary, its idea cards and a quiz' },
  { minutes: 15, description: 'A full summary, its idea cards and a quiz' },
];

export default function TimeScreen() {
  const { dailyMinutes } = useOnboarding();
  return (
    <Screen
      footer={<Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />}
    >
      <AppText variant="title">How much time do you have each day?</AppText>
      <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
        {OPTIONS.map((o) => (
          <OptionCard
            key={o.minutes}
            label={`${o.minutes} minutes`}
            description={o.description}
            selected={dailyMinutes === o.minutes}
            onPress={() => dispatch({ type: 'setDailyMinutes', minutes: o.minutes })}
          />
        ))}
      </View>
    </Screen>
  );
}
