import { Stack } from 'expo-router';

// T026: settings stack (account, subscription, notifications, downloads are added later).
export default function SettingsLayout() {
  return <Stack screenOptions={{ headerShown: true, title: 'Settings' }} />;
}
