'use client';

// T031: goal tags (one primary), topics, difficulty, estimated reading time, formats, tier,
// source reference and the AI-assisted flag.
import { CONTENT_FORMATS, DIFFICULTIES, GOALS, type GoalSlug } from '@insightvault/shared';
import { useState } from 'react';

import { errorsAt, type FieldError, type PieceDraft } from '@/lib/content';

import { TextField, fieldId } from './components/fields';

interface Props {
  draft: PieceDraft;
  errors: readonly FieldError[];
  onChange: (patch: Partial<PieceDraft>) => void;
}

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function Errors({ errors, path }: { errors: readonly FieldError[]; path: string }) {
  const messages = errorsAt(errors, path, true);
  if (!messages.length) return null;
  return <span className="error-text">{messages.join('. ')}</span>;
}

export function MetadataPanel({ draft, errors, onChange }: Props) {
  const [topicsText, setTopicsText] = useState(draft.topics.join(', '));

  const toggleGoal = (slug: GoalSlug, checked: boolean) => {
    if (checked) {
      const isPrimary = draft.goals.length === 0;
      onChange({ goals: [...draft.goals, { slug, isPrimary }] });
    } else {
      const rest = draft.goals.filter((g) => g.slug !== slug);
      if (rest.length && !rest.some((g) => g.isPrimary)) rest[0] = { ...rest[0]!, isPrimary: true };
      onChange({ goals: rest });
    }
  };
  const setPrimary = (slug: GoalSlug) =>
    onChange({ goals: draft.goals.map((g) => ({ ...g, isPrimary: g.slug === slug })) });

  return (
    <section className="card stack" aria-labelledby="metadata-title">
      <h2 id="metadata-title">Metadata</h2>

      <fieldset id={fieldId('goals')} aria-invalid={errorsAt(errors, 'goals', true).length > 0}>
        <legend>Goals (tick all that apply, choose one primary)</legend>
        {GOALS.map((goal) => {
          const tagged = draft.goals.find((g) => g.slug === goal.slug);
          return (
            <div key={goal.slug} className="row" style={{ justifyContent: 'space-between' }}>
              <label className="check">
                <input
                  type="checkbox"
                  checked={!!tagged}
                  onChange={(e) => toggleGoal(goal.slug, e.target.checked)}
                />
                {goal.name}
              </label>
              <label className="check hint">
                <input
                  type="radio"
                  name="primary-goal"
                  disabled={!tagged}
                  checked={!!tagged?.isPrimary}
                  onChange={() => setPrimary(goal.slug)}
                  aria-label={`${goal.name} is the primary goal`}
                />
                Primary
              </label>
            </div>
          );
        })}
        <Errors errors={errors} path="goals" />
      </fieldset>

      <div className="field">
        <label htmlFor="field-topics">
          <span>Topics</span>
        </label>
        <input
          id="field-topics"
          type="text"
          value={topicsText}
          placeholder="focus, habits"
          onChange={(e) => setTopicsText(e.target.value)}
          onBlur={() =>
            onChange({
              topics: topicsText
                .split(',')
                .map((t) => t.trim())
                .filter(Boolean),
            })
          }
        />
        <span className="hint">Comma-separated. Used for search.</span>
      </div>

      <div className="field">
        <label htmlFor={fieldId('difficulty')}>
          <span>Difficulty</span>
        </label>
        <select
          id={fieldId('difficulty')}
          value={draft.difficulty ?? ''}
          aria-invalid={errorsAt(errors, 'difficulty').length > 0}
          onChange={(e) =>
            onChange({ difficulty: (e.target.value || null) as PieceDraft['difficulty'] })
          }
        >
          <option value="">Choose…</option>
          {DIFFICULTIES.map((d) => (
            <option key={d} value={d}>
              {label(d)}
            </option>
          ))}
        </select>
        <Errors errors={errors} path="difficulty" />
      </div>

      <div className="field">
        <label htmlFor={fieldId('estMinutes')}>
          <span>Estimated reading time (minutes)</span>
        </label>
        <input
          id={fieldId('estMinutes')}
          type="number"
          min={1}
          step={1}
          value={draft.estMinutes ?? ''}
          aria-invalid={errorsAt(errors, 'estMinutes').length > 0}
          onChange={(e) =>
            onChange({ estMinutes: e.target.value === '' ? null : Number(e.target.value) })
          }
        />
        <span className="hint">10-minute users only get summaries of 10 minutes or less.</span>
        <Errors errors={errors} path="estMinutes" />
      </div>

      <fieldset id={fieldId('formats')}>
        <legend>Formats</legend>
        {CONTENT_FORMATS.map((f) => (
          <label key={f} className="check">
            <input
              type="checkbox"
              checked={draft.formats.includes(f)}
              onChange={(e) =>
                onChange({
                  formats: e.target.checked
                    ? [...draft.formats, f]
                    : draft.formats.filter((x) => x !== f),
                })
              }
            />
            {label(f)}
          </label>
        ))}
        <Errors errors={errors} path="formats" />
      </fieldset>

      <fieldset>
        <legend>Tier</legend>
        {(['free', 'premium'] as const).map((t) => (
          <label key={t} className="check">
            <input
              type="radio"
              name="tier"
              checked={draft.tier === t}
              onChange={() => onChange({ tier: t })}
            />
            {label(t)}
          </label>
        ))}
      </fieldset>

      <fieldset id={fieldId('source')}>
        <legend>Source (shown to users, FR-016)</legend>
        <label className="check">
          <input
            type="radio"
            name="source-type"
            checked={draft.source.type === 'book'}
            onChange={() => onChange({ source: { type: 'book', title: '', author: '' } })}
          />
          Non-fiction book
        </label>
        <label className="check">
          <input
            type="radio"
            name="source-type"
            checked={draft.source.type === 'original'}
            onChange={() => onChange({ source: { type: 'original' } })}
          />
          Original analysis
        </label>
        {draft.source.type === 'book' && (
          <>
            <TextField
              label="Book title"
              path="source.title"
              value={draft.source.title}
              errors={errors}
              onChange={(title) =>
                onChange({
                  source: {
                    ...(draft.source as { type: 'book'; title: string; author: string }),
                    title,
                  },
                })
              }
            />
            <TextField
              label="Author"
              path="source.author"
              value={draft.source.author}
              errors={errors}
              onChange={(author) =>
                onChange({
                  source: {
                    ...(draft.source as { type: 'book'; title: string; author: string }),
                    author,
                  },
                })
              }
            />
          </>
        )}
        <Errors errors={errors} path="source" />
      </fieldset>

      <label className="check">
        <input
          type="checkbox"
          checked={draft.aiAssisted}
          onChange={(e) => onChange({ aiAssisted: e.target.checked })}
        />
        <span>
          AI-assisted draft
          <span className="hint" style={{ display: 'block' }}>
            The reviewer must also verify facts, originality and disputed claims (FR-015).
          </span>
        </span>
      </label>
    </section>
  );
}
