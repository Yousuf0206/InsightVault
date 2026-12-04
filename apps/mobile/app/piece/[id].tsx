// T057: today's session player and summary reader.
//   /piece/<id>               — play today's session (Summary or Cards, resumable)
//   /piece/<id>?mode=summary  — read the full summary: today's piece (after a Cards session) or a
//                               piece from the Stash or Discover (get_reader_piece); Premium
//                               pieces open as a preview for free users (T080)
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, IconButton, Screen, spacing, useTheme } from '@/components';
import { AudioSection } from '@/features/audio/AudioSection';
import { useOnboarding } from '@/features/onboarding/store';
import { CardsSession } from '@/features/session/CardsSession';
import { CompletionView } from '@/features/session/CompletionView';
import { normalizePosition, SessionFlow } from '@/features/session/SessionFlow';
import { SessionHeader } from '@/features/session/SessionHeader';
import { SummaryReader } from '@/features/session/SummaryReader';
import { PremiumPreview } from '@/features/discover/PremiumPreview';
import { DownloadButton } from '@/features/offline/DownloadButton';
import { getDownloadedPiece } from '@/features/offline/downloads';
import { fetchReaderPiece } from '@/features/stash/api';
import { LimitNotice } from '@/features/stash/LimitNotice';
import { SaveButton } from '@/features/stash/SaveButton';
import {
  completeToday,
  loadToday,
  markStarted,
  setPosition,
  useToday,
} from '@/features/today/store';
import { track } from '@/services/analytics';
import type { ReaderPiece } from '@/starter-content';

export default function PieceScreen() {
  const router = useRouter();
  const { id, mode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const today = useToday();
  const { colors } = useTheme();
  const { goals, format } = useOnboarding();
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const session = today.session?.piece.id === id ? today.session : null;
  const readOnly = mode === 'summary';

  useEffect(() => {
    if (session && !readOnly) markStarted();
  }, [session, readOnly]);

  // Opened directly (reload, deep link): Today hasn't loaded the session yet.
  useEffect(() => {
    if (today.status === 'idle') void loadToday();
  }, [today.status]);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/today'));

  if (readOnly && !session && today.status !== 'idle' && today.status !== 'loading') {
    return <LibraryPiece id={id} onClose={close} />;
  }
  if (!session && (today.status === 'idle' || today.status === 'loading')) {
    return (
      <Screen scroll={false}>
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <AppText muted>Opening your session…</AppText>
        </View>
      </Screen>
    );
  }
  if (!session) {
    return (
      <Screen footer={<Button label="Back to Today" onPress={() => router.replace('/today')} />}>
        <Unavailable text="Open today’s session from the Today tab." />
      </Screen>
    );
  }
  const { piece } = session;

  if (readOnly) {
    return (
      <Screen footer={<Button label="Done" variant="secondary" onPress={close} />}>
        <IconButton icon="arrow-back" label="Back" onPress={close} />
        <SessionHeader piece={piece} sessionType="summary" goals={goals} />
        <View style={styles.actions}>
          <SaveButton itemType="piece" itemId={piece.id} itemLabel={piece.title} />
        </View>
        <LimitNotice />
        <AudioSection piece={audioPiece(piece)} fromTodaySession startOpen={false} />
        <SummaryReader piece={piece} />
      </Screen>
    );
  }

  const finish = async () => {
    setFinishing(true);
    setError(null);
    try {
      await completeToday();
    } catch {
      setError('We couldn’t save your session. Check your connection and try again.');
    } finally {
      setFinishing(false);
    }
  };

  if (session.completed_at) {
    return (
      <Screen>
        <SessionHeader piece={piece} sessionType={session.session_type} goals={goals} />
        <CompletionView
          result={today.completion}
          offline={today.completedOffline}
          onReadSummary={
            session.session_type === 'cards'
              ? () =>
                  router.push({
                    pathname: '/piece/[id]',
                    params: { id: piece.id, mode: 'summary' },
                  })
              : undefined
          }
          onDiscover={() => router.replace('/discover')}
          onDone={() => router.replace('/today')}
        />
      </Screen>
    );
  }

  const position = normalizePosition(session.resume_position, session.session_type);
  const onQuizAnswer = (qi: number, correct: boolean) =>
    track('quiz_answered', {
      piece_id: piece.id,
      question_id: `${piece.id}#${qi}`,
      is_correct: correct,
    });

  return (
    <Screen>
      <IconButton icon="close" label="Close" onPress={close} />
      <SessionHeader
        piece={piece}
        sessionType={session.session_type}
        goals={goals}
        fallbackReason={session.fallback_reason}
      />
      <View style={styles.actions}>
        <SaveButton itemType="piece" itemId={piece.id} itemLabel={piece.title} />
      </View>
      <LimitNotice />
      {/* FR-032: Summary sessions open in audio mode for "Listening" users; Cards sessions offer it. */}
      <AudioSection
        piece={audioPiece(piece)}
        fromTodaySession
        startOpen={format === 'listen' && session.session_type === 'summary'}
      />
      {session.session_type === 'cards' ? (
        <CardsSession
          piece={piece}
          position={position}
          onPositionChange={setPosition}
          onQuizAnswer={onQuizAnswer}
          onComplete={finish}
        />
      ) : (
        <SessionFlow
          piece={piece}
          sessionType="summary"
          position={position}
          onPositionChange={setPosition}
          onQuizAnswer={onQuizAnswer}
          onComplete={finish}
        />
      )}
      {finishing && (
        <View style={styles.saving}>
          <ActivityIndicator color={colors.primary} />
          <AppText muted>Saving…</AppText>
        </View>
      )}
      {error && (
        <View style={[styles.error, { backgroundColor: colors.dangerSoft }]}>
          <View style={styles.saving}>
            <Icon name="alert-circle" size={20} color={colors.danger} />
            <AppText accessibilityRole="alert" style={styles.flex}>
              {error}
            </AppText>
          </View>
          <Button label="Try again" icon="refresh" onPress={finish} />
        </View>
      )}
    </Screen>
  );
}

const audioPiece = (p: ReaderPiece & { id: string }) => ({
  id: p.id,
  title: p.title,
  author: p.source.type === 'book' ? p.source.author : undefined,
});

/** A summary opened from the Stash or Discover: loaded on demand, read-only. */
function LibraryPiece({ id, onClose }: { id: string; onClose: () => void }) {
  const { colors } = useTheme();
  const [piece, setPiece] = useState<(ReaderPiece & { id: string; locked?: boolean }) | null>(null);
  const [failed, setFailed] = useState(false);
  const [offlineCopy, setOfflineCopy] = useState(false);

  useEffect(() => {
    let live = true;
    fetchReaderPiece(id).then(
      (p) => live && setPiece(p),
      // T104: offline (or server error) → the downloaded copy, if there is one (US10 scenario 2).
      async () => {
        const local = await getDownloadedPiece(id).catch(() => null);
        if (!live) return;
        if (local) {
          setPiece(local);
          setOfflineCopy(true);
        } else setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [id]);

  if (failed) {
    return (
      <Screen footer={<Button label="Back" onPress={onClose} />}>
        <Unavailable text="You may be offline, or it may have been removed. Downloaded pieces open without a connection; Premium members can download pieces from the reader." />
      </Screen>
    );
  }
  if (!piece) {
    return (
      <Screen scroll={false}>
        <View style={styles.center} accessibilityLiveRegion="polite">
          <ActivityIndicator color={colors.primary} />
          <AppText muted>Opening…</AppText>
        </View>
      </Screen>
    );
  }
  if (piece.locked) {
    return (
      <Screen footer={<Button label="Done" variant="secondary" onPress={onClose} />}>
        <IconButton icon="arrow-back" label="Back" onPress={onClose} />
        <SessionHeader piece={piece} sessionType="summary" />
        <PremiumPreview piece={piece} />
      </Screen>
    );
  }
  return (
    <Screen footer={<Button label="Done" variant="secondary" onPress={onClose} />}>
      <IconButton icon="arrow-back" label="Back" onPress={onClose} />
      <SessionHeader piece={piece} sessionType="summary" />
      {offlineCopy ? (
        <AppText variant="caption" muted>
          You’re offline. Showing your downloaded copy.
        </AppText>
      ) : null}
      <View style={styles.actions}>
        <SaveButton itemType="piece" itemId={piece.id} itemLabel={piece.title} />
        <DownloadButton pieceId={piece.id} title={piece.title} />
      </View>
      <LimitNotice />
      <AudioSection piece={audioPiece(piece)} fromTodaySession={false} startOpen={false} />
      <SummaryReader piece={piece} />
    </Screen>
  );
}

function Unavailable({ text }: { text: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.center}>
      <View style={[styles.emptyIcon, { backgroundColor: colors.surfaceMuted }]}>
        <Icon name="document-lock-outline" size={28} color={colors.textMuted} />
      </View>
      <AppText variant="title" style={styles.textCenter}>
        This piece isn’t available
      </AppText>
      <AppText muted style={styles.textCenter}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  textCenter: { textAlign: 'center' },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  saving: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  error: { gap: spacing.sm, padding: spacing.md, borderRadius: 18 },
  flex: { flex: 1 },
});
