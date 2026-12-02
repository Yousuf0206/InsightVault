import { StyleSheet, View } from 'react-native';

import { AppText } from './AppText';
import { spacing, useTheme } from './theme';

/** Empty-state screen used by the tab shell until each feature lands. */
export function Placeholder({ title, message }: { title: string; message: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <AppText variant="title">{title}</AppText>
      <AppText muted style={styles.message}>
        {message}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.lg },
  message: { marginTop: spacing.sm, textAlign: 'center' },
});
