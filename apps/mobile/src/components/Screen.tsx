import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SCREEN_PADDING, spacing, useTheme } from './theme';

interface ScreenProps {
  children: ReactNode;
  /** Pinned to the bottom (primary actions), outside the scroll area. */
  footer?: ReactNode;
  scroll?: boolean;
  /** Safe-area edges to pad. Screens under a native header (Settings) pass ['bottom']. */
  edges?: ('top' | 'bottom')[];
}

/** Safe-area page with themed background, scrollable body and an optional pinned footer. */
export function Screen({
  children,
  footer,
  scroll = true,
  edges = ['top', 'bottom'],
}: ScreenProps) {
  const { colors } = useTheme();
  const body = scroll ? (
    <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.body, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={edges}>
      {body}
      {footer && <View style={styles.footer}>{footer}</View>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  body: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
    gap: spacing.md,
    flexGrow: 1,
  },
  footer: { paddingHorizontal: SCREEN_PADDING, paddingBottom: spacing.md, gap: spacing.sm },
});
