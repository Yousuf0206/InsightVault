'use client';

// T029 / T035: content editor with live template validation, server publish checks and
// workflow actions. Field errors from zod (client) and publish_errors (server) share paths.
import type { ContentStatus } from '@insightvault/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, useTransition } from 'react';

import { StatusBadge } from '@/components/status-badge';
import {
  isLocked,
  mergeErrors,
  slugify,
  validateDraft,
  type AudioAsset,
  type FieldError,
  type PieceDraft,
} from '@/lib/content';

import {
  cancelSchedule,
  publishNow,
  savePiece,
  schedulePiece,
  submitForReview,
  unpublish,
  type ActionResult,
} from './actions';
import { AudioPanel } from './audio';
import { TextField, fieldId } from './components/fields';
import {
  FlashcardsEditor,
  IdeaCardsEditor,
  KeyInsightsEditor,
  QuizEditor,
} from './components/sections';
import { MetadataPanel } from './metadata';

interface Props {
  id: string | null;
  initial: PieceDraft;
  status: ContentStatus;
  publishAt: string | null;
  audio: AudioAsset[];
  serverErrors: FieldError[];
}

/** Server-only errors the client can't compute; they stay visible while editing. */
const SERVER_ONLY = (e: FieldError) =>
  e.path === 'review' || e.path === 'slug' || e.path === 'formats';

const toLocalInput = (iso: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
};

export function PieceEditor({
  id,
  initial,
  status,
  publishAt,
  audio,
  serverErrors: initialServerErrors,
}: Props) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  const [savedJson, setSavedJson] = useState(() => JSON.stringify(initial));
  const [slugTouched, setSlugTouched] = useState(initial.slug !== '');
  const [serverErrors, setServerErrors] = useState(initialServerErrors);
  const [serverFresh, setServerFresh] = useState(true);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [scheduleAt, setScheduleAt] = useState(toLocalInput(publishAt));
  const [pending, startTransition] = useTransition();

  const locked = isLocked(status);
  const dirty = JSON.stringify(draft) !== savedJson;
  const clientErrors = useMemo(() => validateDraft(draft), [draft]);
  const errors = mergeErrors(
    clientErrors,
    serverFresh ? serverErrors : serverErrors.filter(SERVER_ONLY),
  );
  const reviewErrors = errors.filter((e) => e.path === 'review');
  const templateErrors = errors.filter((e) => e.path !== 'review');

  const patch = (p: Partial<PieceDraft>) => {
    setServerFresh(false);
    setDraft((d) => {
      const next = { ...d, ...p };
      if (p.title !== undefined && !slugTouched) next.slug = slugify(p.title);
      return next;
    });
  };

  const run = (action: () => Promise<ActionResult>, afterSave = false) =>
    startTransition(async () => {
      const r = await action();
      setResult(r);
      setServerErrors(r.errors);
      setServerFresh(true);
      if (r.ok && afterSave) setSavedJson(JSON.stringify(draft));
      if (r.ok && !id && r.id) router.replace(`/content/${r.id}/edit`);
      if (!r.ok && r.errors[0])
        document.getElementById(fieldId(r.errors[0].path))?.scrollIntoView({ block: 'center' });
    });

  return (
    <div className="editor">
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault();
          run(() => savePiece(id, draft), true);
        }}
      >
        <div className="page-head">
          <div className="row">
            <h1>{id ? draft.title || 'Untitled' : 'New piece'}</h1>
            <StatusBadge status={status} />
            {dirty && <span className="badge">Unsaved changes</span>}
          </div>
          {id && <Link href={`/content/${id}/preview`}>Preview</Link>}
        </div>

        {locked && (
          <p className="banner">
            This piece is published, so its content is locked. Unpublish it to make changes; it will
            then need review again before it goes live.
          </p>
        )}

        <fieldset disabled={locked || pending} className="stack">
          <section className="section">
            <TextField
              label="Title"
              path="title"
              value={draft.title}
              errors={errors}
              onChange={(title) => patch({ title })}
            />
            <TextField
              label="Slug"
              path="slug"
              value={draft.slug}
              errors={errors}
              onChange={(slug) => {
                setSlugTouched(true);
                patch({ slug });
              }}
              hint="Lowercase words separated by hyphens."
            />
            <TextField
              label="Hook"
              path="hook"
              value={draft.hook}
              errors={errors}
              multiline
              rows={2}
              onChange={(hook) => patch({ hook })}
              hint="One or two sentences that make the reader want the rest."
            />
          </section>

          <KeyInsightsEditor
            value={draft.keyInsights}
            errors={errors}
            onChange={(keyInsights) => patch({ keyInsights })}
          />

          <section className="section">
            <TextField
              label="What You Can Do Differently"
              path="applicationSection"
              value={draft.applicationSection}
              errors={errors}
              multiline
              rows={4}
              onChange={(applicationSection) => patch({ applicationSection })}
            />
            <TextField
              label="One-liner takeaway"
              path="oneLiner"
              value={draft.oneLiner}
              errors={errors}
              onChange={(oneLiner) => patch({ oneLiner })}
            />
          </section>

          <IdeaCardsEditor
            value={draft.ideaCards}
            errors={errors}
            onChange={(ideaCards) => patch({ ideaCards })}
          />
          <QuizEditor
            value={draft.quizQuestions}
            errors={errors}
            onChange={(quizQuestions) => patch({ quizQuestions })}
          />
          <FlashcardsEditor
            value={draft.flashcardPoints}
            errors={errors}
            onChange={(flashcardPoints) => patch({ flashcardPoints })}
          />
        </fieldset>
      </form>

      <aside className="editor-side" aria-label="Publishing">
        <section className="card stack" aria-labelledby="publish-title">
          <h2 id="publish-title">Publishing</h2>

          {result && (
            <p role="status" className={`banner ${result.ok ? 'banner-success' : 'banner-error'}`}>
              {result.message}
            </p>
          )}

          {!locked && (
            <button
              type="button"
              className="btn"
              disabled={pending || (!dirty && !!id)}
              onClick={() => run(() => savePiece(id, draft), true)}
            >
              {pending ? 'Working…' : id ? 'Save draft' : 'Create draft'}
            </button>
          )}

          {id && (status === 'draft' || status === 'unpublished') && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={pending || templateErrors.length > 0}
              onClick={() => run(() => submitForReview(id, draft), true)}
            >
              Submit for review
            </button>
          )}
          {status === 'in_review' && (
            <p className="muted">Waiting for a second editor to review.</p>
          )}

          {id && status === 'approved' && (
            <>
              <button
                type="button"
                className="btn btn-primary"
                disabled={pending || dirty}
                onClick={() => run(() => publishNow(id))}
              >
                Publish now
              </button>
              <label className="field">
                <span>Or schedule for</span>
                <input
                  type="datetime-local"
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                />
              </label>
              <button
                type="button"
                className="btn"
                disabled={pending || dirty || !scheduleAt}
                onClick={() => run(() => schedulePiece(id, new Date(scheduleAt).toISOString()))}
              >
                Schedule
              </button>
              {dirty && (
                <p className="hint">
                  Save first. Saving changed content returns the piece to draft.
                </p>
              )}
            </>
          )}

          {id && status === 'scheduled' && (
            <>
              <p>
                Publishes at {publishAt ? new Date(publishAt).toLocaleString('en-GB') : '—'} if it
                still passes every check.
              </p>
              <button
                type="button"
                className="btn"
                disabled={pending}
                onClick={() => run(() => cancelSchedule(id))}
              >
                Cancel schedule
              </button>
            </>
          )}

          {id && status === 'published' && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={pending}
              onClick={() => run(() => unpublish(id))}
            >
              Unpublish
            </button>
          )}

          {(templateErrors.length > 0 || reviewErrors.length > 0) && (
            <div>
              <h3>Before publishing</h3>
              <ul className="error-list">
                {templateErrors.slice(0, 12).map((e) => (
                  <li key={`${e.path}-${e.message}`}>
                    <a href={`#${fieldId(e.path)}`}>{e.message}</a>{' '}
                    <span className="hint mono">{e.path}</span>
                  </li>
                ))}
                {templateErrors.length > 12 && <li>…and {templateErrors.length - 12} more</li>}
                {reviewErrors.map((e) => (
                  <li key={e.message}>{e.message}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <fieldset disabled={locked || pending}>
          <MetadataPanel draft={draft} errors={errors} onChange={patch} />
        </fieldset>
        {id ? (
          <AudioPanel pieceId={id} assets={audio} locked={locked} />
        ) : (
          <p className="hint">Create the draft to upload audio.</p>
        )}
      </aside>
    </div>
  );
}
