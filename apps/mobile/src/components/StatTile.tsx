// A number with an icon and a label (Progress, Today completion).
import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { Card } from './Card';
import { Icon, type IconName } from './Icon';
import { radius, useTheme } from './theme';

export function StatTile({
  value,
  label,
  icon,
  tint,
}: {
  value: number | string;
  label: string;
  icon: IconName;
  /** Icon color; defaults to primary. */
  tint?: { fg: string; bg: string };
}) {
  const { colors } = useTheme();
  const t = tint ?? { fg: colors.onPrimarySoft, bg: colors.primarySoft };
  return (
    <Card style={styles.root} accessible accessibilityLabel={`${value} ${label}`}>
      <View style={[styles.icon, { backgroundColor: t.bg }]}>
        <Icon name={icon} size={18} color={t.fg} />
      </View>
      <AppText variant="title">{value}</AppText>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flexGrow: 1, flexBasis: 100, gap: 4 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
});
