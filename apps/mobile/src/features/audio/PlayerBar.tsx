// T082: player controls — play/pause, ±15 s, speed 0.75x–2x, progress (FR-030).
// Loads the piece's audio when shown but never starts playback by itself (FR-032).
import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, Card, Chip, spacing, useTheme } from '@/components';

import {
  loadAudio,
  pause,
  play,
  setRate,
  skip,
  SKIP_SECONDS,
  SPEEDS,
  stopAudio,
  usePlayer,
  type AudioInfo,
} from './player';

const clock = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
};

interface Props {
  piece: { id: string; title: string; author?: string };
  /** From get_audio; must be allowed. */
  info: AudioInfo;
  fromTodaySession: boolean;
}

export function PlayerBar({ piece, info, fromTodaySession }: Props) {
  const { colors } = useTheme();
  const p = usePlayer();

  // Plays on in the background (FR-030); leaving the screen stops it and saves the position.
  useEffect(() => {
    void loadAudio(piece, info, { fromTodaySession });
    return stopAudio;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once per piece
  }, [piece.id]);

  const mine = p.pieceId === piece.id;
  if (!mine || p.status === 'loading' || p.status === 'idle') {
    return (
      <Card style={styles.root}>
        <ActivityIndicator color={colors.primary} accessibilityLabel="Loading audio" />
      </Card>
    );
  }
  if (p.status === 'error') {
    return (
      <Card style={styles.root}>
        <AppText accessibilityRole="alert">{p.error}</AppText>
      </Card>
    );
  }

  return (
    <Card style={styles.root} accessibilityLabel="Audio player">
      <AppText
        variant="caption"
        muted
        accessibilityLabel={`${clock(p.position)} of ${clock(p.duration)}`}
      >
        {clock(p.position)} / {clock(p.duration)}
      </AppText>
      <View
        style={[styles.track, { backgroundColor: colors.border }]}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View
          style={[
            styles.fill,
            {
              backgroundColor: colors.primary,
              width: `${p.duration ? Math.min(100, (p.position / p.duration) * 100) : 0}%`,
            },
          ]}
        />
      </View>
      <View style={styles.controls}>
        <Button
          label={`−${SKIP_SECONDS}s`}
          variant="secondary"
          accessibilityLabel={`Back ${SKIP_SECONDS} seconds`}
          onPress={() => void skip(-SKIP_SECONDS)}
        />
        <Button label={p.playing ? 'Pause' : 'Play'} onPress={p.playing ? pause : play} />
        <Button
          label={`+${SKIP_SECONDS}s`}
          variant="secondary"
          accessibilityLabel={`Forward ${SKIP_SECONDS} seconds`}
          onPress={() => void skip(SKIP_SECONDS)}
        />
      </View>
      <View style={styles.speeds} accessibilityLabel="Playback speed">
        {SPEEDS.map((s) => (
          <Chip key={s} label={`${s}x`} selected={p.rate === s} onPress={() => setRate(s)} />
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  track: { height: 4, borderRadius: 2, overflow: 'hidden' },
  fill: { height: 4 },
  controls: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  speeds: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
});
