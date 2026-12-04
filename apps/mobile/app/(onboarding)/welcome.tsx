// T041: Welcome. Logo, name, tagline, punchline, Get Started. No sign-up, no paywall (FR-001).
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn } from 'react-native-reanimated';

import {
  AppText,
  Button,
  Icon,
  type IconName,
  radius,
  Screen,
  spacing,
  useTheme,
} from '@/components';
import { dispatch } from '@/features/onboarding/store';

const POINTS: { icon: IconName; text: string }[] = [
  { icon: 'time-outline', text: 'One focused session a day, 5 to 15 minutes' },
  { icon: 'albums-outline', text: 'Key ideas as cards, then a quick quiz' },
  { icon: 'flame-outline', text: 'Build a streak and keep what you learn' },
];

export default function WelcomeScreen() {
  const { colors } = useTheme();
  return (
    <Screen
      footer={
        <Button
          label="Get Started"
          icon="arrow-forward"
          onPress={() => dispatch({ type: 'start' })}
        />
      }
    >
      <View style={styles.center}>
        <Animated.View
          entering={ZoomIn.duration(500).springify()}
          style={[styles.halo, { backgroundColor: colors.primarySoft }]}
        >
          <Image
            source={require('@/assets/images/icon.png')}
            style={styles.logo}
            accessibilityIgnoresInvertColors
            accessible
            accessibilityLabel="InsightVault logo"
          />
        </Animated.View>
        <Animated.View entering={FadeInDown.delay(150).duration(450)} style={styles.titles}>
          <AppText variant="display" style={styles.text}>
            InsightVault
          </AppText>
          <AppText variant="heading" style={[styles.text, { color: colors.accent }]}>
            Your vault of powerful insights
          </AppText>
          <AppText muted style={styles.text}>
            Become smarter every day — in the time it takes to scroll.
          </AppText>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(300).duration(450)} style={styles.points}>
          {POINTS.map((p) => (
            <View key={p.text} style={styles.point}>
              <View style={[styles.pointIcon, { backgroundColor: colors.primarySoft }]}>
                <Icon name={p.icon} size={18} color={colors.onPrimarySoft} />
              </View>
              <AppText style={styles.pointText}>{p.text}</AppText>
            </View>
          ))}
        </Animated.View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
  halo: {
    width: 132,
    height: 132,
    borderRadius: 66,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: { width: 92, height: 92, borderRadius: 24 },
  titles: { gap: spacing.sm, alignItems: 'center' },
  text: { textAlign: 'center' },
  points: { alignSelf: 'stretch', gap: spacing.md, marginTop: spacing.sm },
  point: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  pointIcon: {
    width: 38,
    height: 38,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pointText: { flex: 1 },
});
