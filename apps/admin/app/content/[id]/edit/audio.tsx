'use client';

// T036: upload audio to Supabase Storage with duration detection and narrator type.
import { NARRATOR_TYPES, type NarratorType } from '@insightvault/shared';
import { useState, useTransition } from 'react';

import type { AudioAsset } from '@/lib/content';
import { createClient } from '@/lib/supabase/browser';

import { addAudioAsset, removeAudioAsset } from './audio-actions';

const NARRATOR_LABELS: Record<NarratorType, string> = {
  human: 'Human narrator',
  premium_ai: 'Premium AI voice',
};

/** Reads the duration from the file's metadata in the browser. */
function detectDuration(file: File): Promise<number> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const audio = new Audio();
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      if (Number.isFinite(audio.duration) && audio.duration > 0)
        resolve(Math.round(audio.duration));
      else reject(new Error('Could not read the audio duration.'));
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('This file is not a playable audio file.'));
    };
    audio.src = url;
  });
}

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function AudioPanel({
  pieceId,
  assets,
  locked,
}: {
  pieceId: string;
  assets: AudioAsset[];
  locked: boolean;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [narrator, setNarrator] = useState<NarratorType>('human');
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const upload = () =>
    startTransition(async () => {
      if (!file) return;
      setMessage(null);
      try {
        const durationSec = await detectDuration(file);
        const ext = file.name.split('.').pop()?.toLowerCase() || 'm4a';
        const path = `${pieceId}/${crypto.randomUUID()}.${ext}`;
        const supabase = createClient();
        const { error } = await supabase.storage
          .from('audio')
          .upload(path, file, { contentType: file.type });
        if (error) throw new Error(`Upload failed: ${error.message}`);
        const result = await addAudioAsset(pieceId, path, durationSec, narrator);
        if (!result.ok) {
          await supabase.storage.from('audio').remove([path]);
          throw new Error(result.message);
        }
        setFile(null);
        setInputKey((k) => k + 1); // clear the file picker
        setMessage({ error: false, text: `Uploaded (${fmt(durationSec)}).` });
      } catch (e) {
        setMessage({ error: true, text: e instanceof Error ? e.message : 'Upload failed.' });
      }
    });

  const remove = (asset: AudioAsset) =>
    startTransition(async () => {
      const result = await removeAudioAsset(asset.id);
      if (result.ok) await createClient().storage.from('audio').remove([asset.storagePath]);
      setMessage({ error: !result.ok, text: result.message });
    });

  return (
    <section className="card stack" aria-labelledby="audio-title">
      <h2 id="audio-title">Audio</h2>
      {assets.length === 0 && <p className="muted">No audio yet.</p>}
      {assets.map((a) => (
        <div key={a.id} className="row" style={{ justifyContent: 'space-between' }}>
          <span>
            {fmt(a.durationSec)} · {NARRATOR_LABELS[a.narratorType]}
          </span>
          <button
            type="button"
            className="btn btn-small btn-danger"
            disabled={locked || pending}
            onClick={() => remove(a)}
          >
            Remove
          </button>
        </div>
      ))}
      {!locked && (
        <>
          <label className="field">
            <span>Audio file</span>
            <input
              key={inputKey}
              type="file"
              accept="audio/*"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>
          <label className="field">
            <span>Narrator</span>
            <select value={narrator} onChange={(e) => setNarrator(e.target.value as NarratorType)}>
              {NARRATOR_TYPES.map((n) => (
                <option key={n} value={n}>
                  {NARRATOR_LABELS[n]}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="btn" disabled={!file || pending} onClick={upload}>
            {pending ? 'Working…' : 'Upload audio'}
          </button>
          <p className="hint">
            Adding or removing audio changes the piece, so it needs review again.
          </p>
        </>
      )}
      {message && (
        <p role="status" className={message.error ? 'error-text' : 'count-ok'}>
          {message.text}
        </p>
      )}
    </section>
  );
}
