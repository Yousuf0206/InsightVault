// T081, T083, T084: one app-wide audio player (expo-audio) with background playback and
// lock-screen controls. The position is saved every 10 s while playing and on pause, seek and
// finish, and restored on the next load (FR-031). With 'doNotMix', phone calls and other apps'
// audio pause us; the paused state shows in the UI and the position is saved, and the user
// resumes when ready (we never resume on our own).
//
// expo-audio replaces react-native-track-player (named in tasks.md): it is maintained with the
// Expo SDK, supports the New Architecture that SDK 58 requires, and covers background playback,
// lock-screen controls and interruptions.
import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { useSyncExternalStore } from 'react';

import { track } from '@/services/analytics';
import { getDownloadedAudio } from '@/features/offline/downloads';
import { supabase } from '@/services/supabase';

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const SKIP_SECONDS = 15;
const SAVE_EVERY_MS = 10_000;

export interface AudioInfo {
  allowed: boolean;
  reason: 'premium' | 'unavailable' | null;
  audio: { path: string; duration_sec: number; narrator_type: string } | null;
  position_sec: number | null;
  /** Set when the audio is downloaded (T103): played from the device, works offline. */
  localUri?: string;
}

export interface PlayerState {
  pieceId: string | null;
  title: string | null;
  status: 'idle' | 'loading' | 'ready' | 'error';
  playing: boolean;
  position: number;
  duration: number;
  rate: number;
  error: string | null;
}

const initial: PlayerState = {
  pieceId: null,
  title: null,
  status: 'idle',
  playing: false,
  position: 0,
  duration: 0,
  rate: 1,
  error: null,
};
let state = initial;
const listeners = new Set<() => void>();
function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  for (const l of listeners) l();
}
export const getPlayer = () => state;
export function usePlayer(): PlayerState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getPlayer,
    getPlayer,
  );
}

export async function fetchAudioInfo(pieceId: string): Promise<AudioInfo> {
  const local = getDownloadedAudio(pieceId);
  const { data, error } = await supabase.rpc('get_audio', { p_piece_id: pieceId });
  if (error) {
    // Offline: a downloaded piece still plays (US10 scenario 2).
    if (local?.audioUri && local.audio) {
      return {
        allowed: true,
        reason: null,
        audio: { path: local.audioUri, ...local.audio },
        position_sec: null,
        localUri: local.audioUri,
      };
    }
    throw new Error(error.message);
  }
  const info = data as unknown as AudioInfo;
  return info.allowed && local?.audioUri ? { ...info, localUri: local.audioUri } : info;
}

let player: AudioPlayer | null = null;
let modeSet = false;
let lastSaved = 0;
let fromToday = false;
let tracked = false;

function savePosition(force = false) {
  const { pieceId, position } = state;
  if (!pieceId) return;
  const now = Date.now();
  if (!force && now - lastSaved < SAVE_EVERY_MS) return;
  lastSaved = now;
  void supabase
    .rpc('save_audio_position', { p_piece_id: pieceId, p_position_sec: Math.floor(position) })
    .then(({ error }) => error && console.warn('[audio] position not saved', error.message));
}

function onStatus(s: AudioStatus) {
  const wasPlaying = state.playing;
  set({
    playing: s.playing,
    position: s.currentTime,
    duration: s.duration || state.duration,
    rate: s.playbackRate || state.rate,
  });
  if (s.didJustFinish) {
    set({ playing: false, position: 0 });
    savePosition(true);
    return;
  }
  if (wasPlaying && !s.playing)
    savePosition(true); // pause or interruption
  else if (s.playing) savePosition();
}

/**
 * Prepares a piece's audio (does not start playback; FR-032: never autoplay).
 * Free users get audio for their Today piece only (FR-033); the server enforces it.
 */
export async function loadAudio(
  piece: { id: string; title: string; author?: string },
  info: AudioInfo,
  opts: { fromTodaySession: boolean },
): Promise<void> {
  if (state.pieceId === piece.id && state.status !== 'error') return;
  if (!info.allowed || !info.audio) {
    set({ ...initial, pieceId: piece.id, status: 'error', error: 'Audio isn’t available' });
    return;
  }
  stopAudio();
  set({
    ...initial,
    pieceId: piece.id,
    title: piece.title,
    status: 'loading',
    duration: info.audio.duration_sec,
  });
  try {
    if (!modeSet) {
      await setAudioModeAsync({
        playsInSilentMode: true,
        shouldPlayInBackground: true,
        interruptionMode: 'doNotMix',
      });
      modeSet = true;
    }
    let uri = info.localUri ?? null;
    if (!uri) {
      const { data, error } = await supabase.storage
        .from('audio')
        .createSignedUrl(info.audio.path, 60 * 60 * 6);
      if (error || !data) throw new Error(error?.message ?? 'No URL');
      uri = data.signedUrl;
    }
    if (state.pieceId !== piece.id) return; // another piece was chosen meanwhile

    player = createAudioPlayer({ uri }, { updateInterval: 500 });
    player.addListener('playbackStatusUpdate', onStatus);
    const start = info.position_sec ?? 0;
    // Restart from the beginning if the last listen was (almost) finished.
    if (start > 0 && start < info.audio.duration_sec - 5) await player.seekTo(start);
    player.setActiveForLockScreen(
      true,
      { title: piece.title, artist: piece.author ?? 'InsightVault', albumTitle: 'InsightVault' },
      { showSeekBackward: true, showSeekForward: true },
    );
    fromToday = opts.fromTodaySession;
    tracked = false;
    set({ status: 'ready', position: start < info.audio.duration_sec - 5 ? start : 0 });
  } catch (e) {
    console.warn('[audio] load failed', e instanceof Error ? e.message : e);
    set({
      status: 'error',
      error: 'We couldn’t load the audio. Check your connection and try again.',
    });
  }
}

export function play() {
  if (!player) return;
  player.play();
  if (!tracked && state.pieceId) {
    tracked = true;
    track('audio_played', {
      piece_id: state.pieceId,
      from_today_session: fromToday,
      speed: state.rate,
    });
  }
}

export function pause() {
  player?.pause();
}

export async function skip(seconds: number) {
  if (!player) return;
  const to = Math.min(Math.max(state.position + seconds, 0), state.duration || Infinity);
  await player.seekTo(to);
  set({ position: to });
  savePosition(true);
}

export function setRate(rate: (typeof SPEEDS)[number]) {
  if (!player) return;
  player.setPlaybackRate(rate, 'high');
  set({ rate });
}

/** Stops and releases the player (saving the position first). */
export function stopAudio() {
  if (!player) return;
  savePosition(true);
  try {
    player.setActiveForLockScreen(false);
    player.pause();
    player.remove();
  } catch {
    // already released
  }
  player = null;
  set(initial);
}
