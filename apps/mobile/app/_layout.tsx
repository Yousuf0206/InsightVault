import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/inter';
import { Stack, useNavigationContainerRef } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';

import { startAccountSync } from '@/features/auth/sessionEffects';
import { startDownloadsSync } from '@/features/offline/downloads';
import { isOnboarded } from '@/features/onboarding/state';
import { useOnboarding } from '@/features/onboarding/store';
import { startOnboardingSync } from '@/features/onboarding/sync';
import { startTodaySync } from '@/features/today/store';
import { startPremiumSync } from '@/features/purchases/entitlements';
import { identify } from '@/services/analytics';
import { startNotificationResponses } from '@/services/notifications';
import { initSentry, navigationIntegration, Sentry } from '@/services/sentry';
import { ensureSession } from '@/services/supabase';

initSentry();
// Keep the splash up until Inter is ready, so text never flashes in the system font.
void SplashScreen.preventAutoHideAsync().catch(() => {});

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
  });
  const fontsReady = fontsLoaded || !!fontError; // on error, fall back to the system font
  useEffect(() => {
    if (fontsReady) void SplashScreen.hideAsync().catch(() => {});
  }, [fontsReady]);

  const onboarding = useOnboarding();
  const onboarded = isOnboarded(onboarding);
  const firstSessionDone = onboarding.firstSessionCompletedAt !== null;
  const navigationRef = useNavigationContainerRef();

  // T112: screen load spans (and the app start measurement) for performance tracking.
  useEffect(() => {
    if (navigationRef) navigationIntegration.registerNavigationContainer(navigationRef);
  }, [navigationRef]);

  useEffect(() => {
    // T021: anonymous session on first launch, no account needed (FR-001). Offline is fine.
    void ensureSession().then((session) => {
      if (session) identify(session.user.id);
    });
    // T046: retry onboarding sync and keep the stored time zone current.
    const stopOnboardingSync = startOnboardingSync();
    // T060/T063: replay queued progress/completions and refresh Today on foreground.
    const stopTodaySync = startTodaySync();
    // T094/T099/T106: RevenueCat identity, Premium state and push token follow the user.
    const stopAccountSync = startAccountSync();
    const stopPremiumSync = startPremiumSync();
    // T105: downloads index; removed once the server confirms Premium has ended.
    const stopDownloadsSync = startDownloadsSync();
    // T108: notification taps → notification_opened + the right screen.
    const stopNotificationResponses = startNotificationResponses();
    return () => {
      stopOnboardingSync();
      stopTodaySync();
      stopAccountSync();
      stopPremiumSync();
      stopDownloadsSync();
      stopNotificationResponses();
    };
  }, []);

  if (!fontsReady) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="piece/[id]" />
        <Stack.Screen name="settings" />
      </Stack.Protected>
      {/* T051: no paywall before the first session is completed (FR-003, Principle I). */}
      <Stack.Protected guard={firstSessionDone}>
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
      </Stack.Protected>
    </Stack>
  );
}

export default Sentry.wrap(RootLayout);
