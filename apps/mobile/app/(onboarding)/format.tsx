// T044: Format (Reading / Listening / Mix of both).
import { FORMAT_OPTIONS, type LearningFormat } from '@insightvault/shared';
import { View } from 'react-native';

import { AppText, Button, Screen, spacing } from '@/components';
import { OptionCard } from '@/features/onboarding/OptionCard';
import { dispatch, useOnboarding } from '@/features/onboarding/store';

const DESCRIPTIONS: Record<LearningFormat, string> = {
  read: 'Read at your own pace',
  listen: 'Listen on the go',
  mix: 'Switch between reading and listening',
};

export default function FormatScreen() {
  const { format } = useOnboarding();
  return (
    <Screen
      footer={<Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />}
    >
      <AppText variant="title">How do you like to learn?</AppText>
      <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
        {FORMAT_OPTIONS.map((o) => (
          <OptionCard
            key={o.value}
            label={o.label}
            description={DESCRIPTIONS[o.value]}
            selected={format === o.value}
            onPress={() => dispatch({ type: 'setFormat', format: o.value })}
          />
        ))}
      </View>
    </Screen>
  );
}
