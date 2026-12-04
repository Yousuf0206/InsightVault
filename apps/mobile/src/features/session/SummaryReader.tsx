// Summary body: Hook, Key Insights, What You Can Do Differently, One-Liner, and the source
// (FR-016). Used by the first session and the Today / Discover reader.
import { StyleSheet, View } from 'react-native';

import { AppText, Card, fonts, GradientCard, Icon, radius, spacing, useTheme } from '@/components';
import type { ReaderPiece } from '@/starter-content';

export function sourceLabel(source: ReaderPiece['source']): string {
  return source.type === 'book'
    ? `Based on ${source.title} by ${source.author}`
    : 'Original analysis';
}

export function SummaryReader({ piece }: { piece: ReaderPiece }) {
  const { colors } = useTheme();
  return (
    <View style={styles.root}>
      <View style={[styles.hookWrap, { borderLeftColor: colors.accent }]}>
        <AppText variant="heading" style={styles.hook}>
          {piece.hook}
        </AppText>
      </View>

      <AppText variant="title" accessibilityRole="header" style={styles.section}>
        Key insights
      </AppText>
      {piece.keyInsights.map((k, i) => (
        <View key={i} style={styles.insight}>
          <View style={[styles.number, { backgroundColor: colors.primarySoft }]}>
            <AppText variant="label" style={{ color: colors.onPrimarySoft }}>
              {i + 1}
            </AppText>
          </View>
          <View style={styles.flex}>
            <AppText variant="heading">{k.heading}</AppText>
            <AppText muted style={styles.body}>
              {k.body}
            </AppText>
          </View>
        </View>
      ))}

      <Card style={styles.apply}>
        <View style={styles.applyHead}>
          <View style={[styles.applyIcon, { backgroundColor: colors.successSoft }]}>
            <Icon name="rocket-outline" size={18} color={colors.success} />
          </View>
          <AppText variant="heading" accessibilityRole="header" style={styles.flex}>
            What you can do differently
          </AppText>
        </View>
        <AppText style={styles.body}>{piece.applicationSection}</AppText>
      </Card>

      <GradientCard style={styles.oneLiner}>
        <Icon name="chatbox-ellipses-outline" size={22} color={colors.onGradientMuted} />
        <AppText variant="heading" style={{ color: colors.onGradient }}>
          {piece.oneLiner}
        </AppText>
      </GradientCard>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  hookWrap: { borderLeftWidth: 3, paddingLeft: spacing.md, paddingVertical: 2 },
  hook: { fontFamily: fonts.regular, fontSize: 19, lineHeight: 28 },
  section: { marginTop: spacing.sm },
  insight: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  number: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  body: { lineHeight: 25 },
  apply: { marginTop: spacing.sm, gap: spacing.md },
  applyHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  applyIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  oneLiner: { gap: spacing.sm },
  flex: { flex: 1, gap: 2 },
});
