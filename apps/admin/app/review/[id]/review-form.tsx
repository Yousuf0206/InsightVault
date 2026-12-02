'use client';

import { REVIEW_CHECKLIST, type ReviewChecklist } from '@insightvault/shared';
import { useState, useTransition } from 'react';

import { submitReview } from './actions';

type Section = keyof typeof REVIEW_CHECKLIST;

export function ReviewForm({
  pieceId,
  version,
  aiAssisted,
}: {
  pieceId: string;
  version: string;
  aiAssisted: boolean;
}) {
  const sections: Section[] = aiAssisted ? ['substance', 'ai_assisted'] : ['substance'];
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const key = (s: Section, k: string) => `${s}.${k}`;
  const complete = sections.every((s) =>
    REVIEW_CHECKLIST[s].every((item) => checked[key(s, item.key)]),
  );

  const checklist = (): ReviewChecklist => {
    const build = (s: Section) =>
      Object.fromEntries(
        REVIEW_CHECKLIST[s].map((item) => [item.key, !!checked[key(s, item.key)]]),
      );
    return {
      substance: build('substance') as ReviewChecklist['substance'],
      ...(aiAssisted
        ? { ai_assisted: build('ai_assisted') as ReviewChecklist['ai_assisted'] }
        : {}),
    };
  };

  const send = (approve: boolean) =>
    startTransition(async () => {
      setError(null);
      const result = await submitReview(pieceId, version, checklist(), approve, notes);
      if (!result.ok) setError(result.message);
    });

  return (
    <section className="card stack" aria-labelledby="review-title">
      <h2 id="review-title">Review</h2>
      {sections.map((s) => (
        <fieldset key={s}>
          <legend>
            {s === 'substance'
              ? 'Substance (every piece)'
              : 'AI-assisted: accuracy and originality'}
          </legend>
          {REVIEW_CHECKLIST[s].map((item) => (
            <label key={item.key} className="check">
              <input
                type="checkbox"
                checked={!!checked[key(s, item.key)]}
                onChange={(e) =>
                  setChecked((c) => ({ ...c, [key(s, item.key)]: e.target.checked }))
                }
              />
              {item.label}
            </label>
          ))}
        </fieldset>
      ))}
      <label className="field">
        <span>Notes for the author</span>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} />
      </label>
      {error && (
        <p role="alert" className="banner banner-error">
          {error}
        </p>
      )}
      <button
        type="button"
        className="btn btn-primary"
        disabled={!complete || pending}
        onClick={() => send(true)}
      >
        Approve
      </button>
      {!complete && <p className="hint">Tick every item to approve.</p>}
      <button
        type="button"
        className="btn btn-danger"
        disabled={pending || !notes.trim()}
        onClick={() => send(false)}
      >
        Request changes
      </button>
      {!notes.trim() && <p className="hint">Add a note to request changes.</p>}
    </section>
  );
}
