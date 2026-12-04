// T026: main tab navigation (plan.md Project Structure: today, discover, stash, progress).
// Each tab draws its own large title (ScreenHeader), so the navigator header is hidden.
import { Tabs } from 'expo-router';
import { type ColorValue, StyleSheet } from 'react-native';

import { fonts, haptics, Icon, type IconName, useTheme } from '@/components';

const tabIcon = (active: IconName, inactive: IconName) => {
  function TabIcon({ focused, color }: { focused: boolean; color: ColorValue }) {
    return <Icon name={focused ? active : inactive} size={24} color={color} />;
  }
  return TabIcon;
};

export default function TabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenListeners={{ tabPress: () => haptics.select() }}
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: colors.tabBar,
          borderTopColor: colors.hairline,
          borderTopWidth: StyleSheet.hairlineWidth,
          paddingTop: 4,
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontFamily: fonts.semibold, fontSize: 12 },
      }}
    >
      <Tabs.Screen
        name="today"
        options={{ title: 'Today', tabBarIcon: tabIcon('sunny', 'sunny-outline') }}
      />
      <Tabs.Screen
        name="discover"
        options={{ title: 'Discover', tabBarIcon: tabIcon('compass', 'compass-outline') }}
      />
      <Tabs.Screen
        name="stash"
        options={{ title: 'Stash', tabBarIcon: tabIcon('bookmark', 'bookmark-outline') }}
      />
      <Tabs.Screen
        name="progress"
        options={{ title: 'Progress', tabBarIcon: tabIcon('flame', 'flame-outline') }}
      />
    </Tabs>
  );
}
