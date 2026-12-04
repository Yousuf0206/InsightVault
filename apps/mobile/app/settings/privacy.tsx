// Settings → Privacy: usage analytics switch (on by default; docs/legal/privacy-policy.md §7)
// and links to the privacy policy and terms.
import { Stack, useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, Card, Screen, spacing, Toggle } from '@/components';
import { SettingsRow } from '@/features/settings/SettingsRow';
import { isAnalyticsEnabled, setAnalyticsEnabled } from '@/services/analytics';

const PRIVACY_URL = process.env.EXPO_PUBLIC_PRIVACY_URL;
const TERMS_URL = process.env.EXPO_PUBLIC_TERMS_URL;

const ANALYTICS_DETAIL =
  'Anonymous usage data, such as which screens and sessions are used, helps us improve the app. ' +
  'It never includes your email or anything you type.';

export default function PrivacySettingsScreen() {
  const router = useRouter();
  const [analytics, setAnalytics] = useState(isAnalyticsEnabled);
  const [error, setError] = useState<string | null>(null);

  const toggle = async (on: boolean) => {
    setAnalytics(on);
    setError(null);
    const saved = await setAnalyticsEnabled(on);
    if (!saved) {
      setError(
        on
          ? 'Analytics are back on for this device.'
          : 'Analytics are off on this device. We’ll update your account when you’re back online.',
      );
    }
  };

  return (
    <Screen edges={['bottom']}>
      <Stack.Screen options={{ title: 'Privacy' }} />
      <Card>
        <View style={styles.toggle}>
          <View style={styles.text}>
            <AppText variant="label">Share usage analytics</AppText>
            <AppText variant="caption" muted>
              {ANALYTICS_DETAIL}
            </AppText>
          </View>
          <Toggle
            accessibilityLabel="Share usage analytics"
            accessibilityHint={ANALYTICS_DETAIL}
            value={analytics}
            onValueChange={(v) => void toggle(v)}
          />
        </View>
      </Card>
      {error ? (
        <AppText variant="caption" accessibilityLiveRegion="polite" muted>
          {error}
        </AppText>
      ) : null}

      <AppText variant="caption" muted>
        Crash reports stay on so we can fix problems. They contain no personal details. We never
        show ads or sell your data.
      </AppText>

      {PRIVACY_URL ? (
        <SettingsRow
          label="Privacy policy"
          icon="document-text-outline"
          hint="Opens in the browser"
          onPress={() => void WebBrowser.openBrowserAsync(PRIVACY_URL)}
        />
      ) : null}
      {TERMS_URL ? (
        <SettingsRow
          label="Terms of use"
          icon="reader-outline"
          hint="Opens in the browser"
          onPress={() => void WebBrowser.openBrowserAsync(TERMS_URL)}
        />
      ) : null}
      <SettingsRow
        label="Delete account and data"
        icon="trash-outline"
        tone="danger"
        detail="In Account settings"
        onPress={() => router.push('/settings/account')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { flex: 1, gap: 2 },
});
