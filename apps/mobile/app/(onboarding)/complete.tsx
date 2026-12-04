// T049: first-session completion. Day 1 streak, 1 insight collected, a skippable account /
// trial prompt, and only then the notification permission request (US1 scenario 6, FR-004).
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import Animated, { FadeInDown } from 'react-native-reanimated';

import { AppText, Button, Screen, spacing, StatTile, useTheme } from '@/components';
import { Celebration } from '@/features/session/Celebration';
import { dispatch, useOnboarding } from '@/features/onboarding/store';
import { registerPushDevice, requestNotificationPermission } from '@/services/notifications';
import { starterPieceFor } from '@/starter-content';

export default function CompleteScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { goals } = useOnboarding();
  const [busy, setBusy] = useState(false);
  if (!goals.length) return null;
  const piece = starterPieceFor(goals);

  const leave = async (to: Href) => {
    setBusy(true);
    // T050: after the completion screen, never before. T106: then store this device's token.
    if ((await requestNotificationPermission()) === 'granted') void registerPushDevice();
    dispatch({ type: 'finish' });
    router.replace(to);
  };

  return (
    <Screen
      footer={
        <>
          <Button
            label="Create a free account"
            icon="person-add-outline"
            onPress={() => leave('/settings')}
            disabled={busy}
          />
          <Button
            label="Start 7-day free trial"
            variant="secondary"
            icon="diamond-outline"
            onPress={() => leave('/paywall?source=first_session')}
            disabled={busy}
          />
          <Button label="Not now" variant="ghost" onPress={() => leave('/today')} disabled={busy} />
        </>
      }
    >
      <View style={styles.center}>
        <Celebration title="Nice work!" subtitle={`You finished “${piece.title}”.`} />
        <Animated.View entering={FadeInDown.delay(320).duration(420)} style={styles.stats}>
          <StatTile
            value="Day 1"
            label="streak"
            icon="flame"
            tint={{ fg: colors.streak, bg: colors.streakSoft }}
          />
          <StatTile value={1} label="insight collected" icon="bulb" />
        </Animated.View>
        <AppText style={styles.text}>
          Save your streak and insights with an account, or try Premium free for 7 days. You can do
          this any time later.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing.lg },
  text: { textAlign: 'center' },
  stats: { flexDirection: 'row', gap: spacing.sm },
});
