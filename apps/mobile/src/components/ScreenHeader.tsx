// Large in-page title for the tab screens, with an optional overline and a Settings button.
// Replaces the navigator header so the title isn't shown twice.
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';
import { radius, spacing, useTheme } from './theme';

export function ScreenHeader({
  title,
  overline,
  settings = true,
}: {
  title: string;
  overline?: string;
  settings?: boolean;
}) {
  const { colors, scheme } = useTheme();
  const router = useRouter();
  return (
    <View style={styles.row}>
      <View style={styles.titles}>
        {overline && (
          <AppText variant="overline" style={{ color: colors.accent }}>
            {overline}
          </AppText>
        )}
        <AppText variant="display">{title}</AppText>
      </View>
      {settings && (
        <PressableScale
          onPress={() => router.push('/settings')}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          haptic="tap"
          hitSlop={8}
          style={[
            styles.gear,
            { backgroundColor: colors.surface },
            scheme === 'dark'
              ? { borderWidth: StyleSheet.hairlineWidth, borderColor: colors.hairline }
              : { boxShadow: colors.shadow },
          ]}
        >
          <Icon name="settings-outline" size={22} />
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  titles: { flex: 1, gap: 2 },
  gear: {
    width: 48,
    height: 48,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
