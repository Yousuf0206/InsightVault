'use client';

// T030: idea card, quiz question and flashcard sub-editors (plus key insights).
import { TEMPLATE_RULES } from '@insightvault/shared';

import {
  emptyQuestion,
  wordCountLabel,
  type FieldError,
  type PieceDraft,
  type QuizDraft,
} from '@/lib/content';

import { ListSection, TextField, fieldId } from './fields';

interface SectionProps<K extends keyof PieceDraft> {
  value: PieceDraft[K];
  errors: readonly FieldError[];
  onChange: (value: PieceDraft[K]) => void;
}

export function KeyInsightsEditor({ value, errors, onChange }: SectionProps<'keyInsights'>) {
  return (
    <ListSection
      title="Key insights"
      path="keyInsights"
      items={value}
      {...TEMPLATE_RULES.keyInsights}
      errors={errors}
      onChange={onChange}
      create={() => ({ heading: '', body: '' })}
      itemLabel={(i) => `Insight ${i + 1}`}
      description="At least 2–3 must be non-obvious (Principle II)."
      renderItem={(item, i, update) => (
        <>
          <TextField
            label="Heading"
            path={`keyInsights.${i}.heading`}
            value={item.heading}
            errors={errors}
            onChange={(heading) => update({ ...item, heading })}
          />
          <TextField
            label="Body"
            path={`keyInsights.${i}.body`}
            value={item.body}
            errors={errors}
            multiline
            onChange={(body) => update({ ...item, body })}
          />
        </>
      )}
    />
  );
}

export function IdeaCardsEditor({ value, errors, onChange }: SectionProps<'ideaCards'>) {
  const { min, max } = TEMPLATE_RULES.ideaCardWords;
  return (
    <ListSection
      title="Idea cards"
      path="ideaCards"
      items={value}
      {...TEMPLATE_RULES.ideaCards}
      errors={errors}
      onChange={onChange}
      create={() => ({ title: '', body: '' })}
      itemLabel={(i) => `Card ${i + 1}`}
      description={`Each card carries one real idea in ${min}–${max} words.`}
      renderItem={(item, i, update) => {
        const wc = wordCountLabel(item.body);
        return (
          <>
            <TextField
              label="Title"
              path={`ideaCards.${i}.title`}
              value={item.title}
              errors={errors}
              onChange={(title) => update({ ...item, title })}
            />
            <TextField
              label="Body"
              path={`ideaCards.${i}.body`}
              value={item.body}
              errors={errors}
              multiline
              rows={4}
              onChange={(body) => update({ ...item, body })}
              hint={
                <span className={wc.ok ? 'count-ok' : 'count-bad'} aria-live="polite">
                  {wc.count} words ({min}–{max})
                </span>
              }
            />
          </>
        );
      }}
    />
  );
}

function QuestionFields({
  item,
  i,
  errors,
  update,
}: {
  item: QuizDraft;
  i: number;
  errors: readonly FieldError[];
  update: (q: QuizDraft) => void;
}) {
  const optionsPath = `quizQuestions.${i}.options`;
  const optionErrors = errors.filter(
    (e) => e.path === optionsPath || e.path.startsWith(`${optionsPath}.`),
  );
  return (
    <>
      <TextField
        label="Question"
        path={`quizQuestions.${i}.prompt`}
        value={item.prompt}
        errors={errors}
        onChange={(prompt) => update({ ...item, prompt })}
        hint="Test understanding or application, not trivia."
      />
      <fieldset id={fieldId(optionsPath)} aria-invalid={optionErrors.length > 0}>
        <legend>Options (3–4) — select the correct answer</legend>
        {item.options.map((option, o) => (
          <div key={o} className="row">
            <input
              type="radio"
              name={`q${i}-correct`}
              checked={item.correctIndex === o}
              onChange={() => update({ ...item, correctIndex: o })}
              aria-label={`Option ${o + 1} is correct`}
            />
            <input
              type="text"
              value={option}
              aria-label={`Option ${o + 1}`}
              style={{ flex: 1, width: 'auto' }}
              onChange={(e) =>
                update({
                  ...item,
                  options: item.options.map((x, k) => (k === o ? e.target.value : x)),
                })
              }
            />
            <button
              type="button"
              className="btn btn-small btn-danger"
              disabled={item.options.length <= 3}
              aria-label={`Remove option ${o + 1}`}
              onClick={() => {
                const options = item.options.filter((_, k) => k !== o);
                const correctIndex =
                  item.correctIndex === o
                    ? 0
                    : item.correctIndex > o
                      ? item.correctIndex - 1
                      : item.correctIndex;
                update({ ...item, options, correctIndex });
              }}
            >
              ×
            </button>
          </div>
        ))}
        <div>
          <button
            type="button"
            className="btn btn-small"
            disabled={item.options.length >= 4}
            onClick={() => update({ ...item, options: [...item.options, ''] })}
          >
            Add option
          </button>
        </div>
        {optionErrors.length > 0 && (
          <span className="error-text">{optionErrors.map((e) => e.message).join('. ')}</span>
        )}
        {errors.some((e) => e.path === `quizQuestions.${i}.correctIndex`) && (
          <span className="error-text">Choose which option is correct.</span>
        )}
      </fieldset>
      <TextField
        label="Explanation (shown after answering)"
        path={`quizQuestions.${i}.explanation`}
        value={item.explanation}
        errors={errors}
        multiline
        rows={2}
        onChange={(explanation) => update({ ...item, explanation })}
      />
    </>
  );
}

export function QuizEditor({ value, errors, onChange }: SectionProps<'quizQuestions'>) {
  return (
    <ListSection
      title="Quiz questions"
      path="quizQuestions"
      items={value}
      {...TEMPLATE_RULES.quizQuestions}
      errors={errors}
      onChange={onChange}
      create={emptyQuestion}
      itemLabel={(i) => `Question ${i + 1}`}
      renderItem={(item, i, update) => (
        <QuestionFields item={item} i={i} errors={errors} update={update} />
      )}
    />
  );
}

export function FlashcardsEditor({ value, errors, onChange }: SectionProps<'flashcardPoints'>) {
  return (
    <ListSection
      title="Flashcard points"
      path="flashcardPoints"
      items={value}
      {...TEMPLATE_RULES.flashcardPoints}
      errors={errors}
      onChange={onChange}
      create={() => ({ front: '', back: '' })}
      itemLabel={(i) => `Flashcard ${i + 1}`}
      description="Stored for a future review feature; not shown in the app yet (FR-018)."
      renderItem={(item, i, update) => (
        <div className="grid-2">
          <TextField
            label="Front"
            path={`flashcardPoints.${i}.front`}
            value={item.front}
            errors={errors}
            onChange={(front) => update({ ...item, front })}
          />
          <TextField
            label="Back"
            path={`flashcardPoints.${i}.back`}
            value={item.back}
            errors={errors}
            onChange={(back) => update({ ...item, back })}
          />
        </div>
      )}
    />
  );
}
