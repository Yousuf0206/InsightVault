// T047: "Your first insight is ready" with the selected goals and Start Session (US1 scenario 4).
import { GOALS } from '@insightvault/shared';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Screen, spacing } from '@/components';
import { dispatch, useOnboarding } from '@/features/onboarding/store';
import { syncOnboarding } from '@/features/onboarding/sync';
import { starterPieceFor } from '@/starter-content';

export default function ReadyScreen() {
  const { goals } = useOnboarding();
  if (!goals.length) return null;
  const names = goals.map((slug) => GOALS.find((g) => g.slug === slug)?.name ?? slug).join(' + ');
  const piece = starterPieceFor(goals);

  const start = () => {
    dispatch({ type: 'ready', at: new Date().toISOString() });
    void syncOnboarding(); // best effort; retried on next foreground if offline
  };

  return (
    <Screen
      footer={
        <>
          <Button label="Start Session" onPress={start} />
          <Button label="Back" variant="ghost" onPress={() => dispatch({ type: 'back' })} />
        </>
      }
    >
      <View style={styles.center}>
        <AppText variant="display" style={styles.text}>
          Your first insight is ready
        </AppText>
        <AppText muted style={styles.text}>
          Selected for: {names}
        </AppText>
        <Card style={styles.card}>
          <AppText variant="heading">{piece.title}</AppText>
          <AppText muted>{piece.hook}</AppText>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', gap: spacing.md },
  text: { textAlign: 'center' },
  card: { marginTop: spacing.md },
});
