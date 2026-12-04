// T044: Format (Reading / Listening / Mix of both).
import { FORMAT_OPTIONS, type LearningFormat } from '@insightvault/shared';
import { View } from 'react-native';

import { Button, type IconName, Screen, spacing } from '@/components';
import { OptionCard } from '@/features/onboarding/OptionCard';
import { StepHeader } from '@/features/onboarding/StepHeader';
import { dispatch, useOnboarding } from '@/features/onboarding/store';

const ICONS: Record<LearningFormat, IconName> = {
  read: 'reader-outline',
  listen: 'headset-outline',
  mix: 'swap-horizontal-outline',
};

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
      <StepHeader step={3} title="How do you like to learn?" />
      <View accessibilityRole="radiogroup" style={{ gap: spacing.sm }}>
        {FORMAT_OPTIONS.map((o) => (
          <OptionCard
            key={o.value}
            label={o.label}
            description={DESCRIPTIONS[o.value]}
            icon={ICONS[o.value]}
            selected={format === o.value}
            onPress={() => dispatch({ type: 'setFormat', format: o.value })}
          />
        ))}
      </View>
    </Screen>
  );
}
