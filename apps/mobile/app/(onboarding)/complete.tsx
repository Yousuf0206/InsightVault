// T049: first-session completion. Day 1 streak, 1 insight collected, a skippable account /
// trial prompt, and only then the notification permission request (US1 scenario 6, FR-004).
import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing } from '@/components';
import { dispatch, useOnboarding } from '@/features/onboarding/store';
import { registerPushDevice, requestNotificationPermission } from '@/services/notifications';
import { starterPieceFor } from '@/starter-content';

export default function CompleteScreen() {
  const router = useRouter();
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
            onPress={() => leave('/settings')}
            disabled={busy}
          />
          <Button
            label="Start 7-day free trial"
            variant="secondary"
            onPress={() => leave('/paywall?source=first_session')}
            disabled={busy}
          />
          <Button label="Not now" variant="ghost" onPress={() => leave('/today')} disabled={busy} />
        </>
      }
    >
      <View style={styles.center}>
        <AppText variant="display" style={styles.text}>
          Nice work!
        </AppText>
        <View style={styles.stats}>
          <Card style={styles.stat} accessible accessibilityLabel="Day 1 streak">
            <AppText variant="display">Day 1</AppText>
            <AppText muted>streak</AppText>
          </Card>
          <Card style={styles.stat} accessible accessibilityLabel="1 insight collected">
            <AppText variant="display">1</AppText>
            <AppText muted>insight collected</AppText>
          </Card>
        </View>
        <AppText muted style={styles.text}>
          You finished “{piece.title}”.
        </AppText>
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
  stats: { flexDirection: 'row', gap: spacing.md },
  stat: { flex: 1, alignItems: 'center' },
});
