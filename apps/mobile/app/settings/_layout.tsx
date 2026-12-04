import { Stack } from 'expo-router';

import { fonts, useTheme } from '@/components';

// T026: settings stack (account, subscription, notifications, downloads, privacy).
export default function SettingsLayout() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        title: 'Settings',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 },
        contentStyle: { backgroundColor: colors.background },
      }}
    />
  );
}
