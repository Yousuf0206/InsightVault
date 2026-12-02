// T041: Welcome. Logo, name, tagline, punchline, Get Started. No sign-up, no paywall (FR-001).
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

import { AppText, Button, Screen, spacing } from '@/components';
import { dispatch } from '@/features/onboarding/store';

export default function WelcomeScreen() {
  return (
    <Screen footer={<Button label="Get Started" onPress={() => dispatch({ type: 'start' })} />}>
      <View style={styles.center}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={styles.logo}
          accessibilityIgnoresInvertColors
          accessible
          accessibilityLabel="InsightVault logo"
        />
        <AppText variant="display" style={styles.text}>
          InsightVault
        </AppText>
        <AppText variant="heading" muted style={styles.text}>
          Your vault of powerful insights
        </AppText>
        <AppText style={styles.text}>
          Become smarter every day — in the time it takes to scroll.
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  logo: { width: 96, height: 96, borderRadius: 24 },
  text: { textAlign: 'center' },
});
