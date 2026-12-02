// T037: how a piece will look on a phone, in Cards form and Summary form (spec US2 sizing rule).
// Static approximation of the app's reading screens; the app's own components live in apps/mobile.
import { GOALS } from '@insightvault/shared';

import type { PieceDraft } from '@/lib/content';

const goalName = (slug: string) => GOALS.find((g) => g.slug === slug)?.name ?? slug;

function SourceLine({ draft }: { draft: PieceDraft }) {
  const text =
    draft.source.type === 'book'
      ? `Based on ${draft.source.title || '…'} by ${draft.source.author || '…'}`
      : 'Original analysis';
  return <p className="phone-muted">{text}</p>;
}

function Header({ draft, kind }: { draft: PieceDraft; kind: 'cards' | 'summary' }) {
  const ordered = [...draft.goals].sort((a, b) => Number(b.isPrimary) - Number(a.isPrimary));
  return (
    <>
      <p className="phone-muted">
        {kind === 'cards'
          ? 'Cards session · 5 min'
          : `Summary session · ${draft.estMinutes ?? '?'} min`}
        {draft.tier === 'premium' ? ' · Premium' : ''}
      </p>
      <h2>{draft.title || 'Untitled'}</h2>
      <div>
        {ordered.map((g) => (
          <span key={g.slug} className="phone-chip">
            {goalName(g.slug)}
          </span>
        ))}
      </div>
      <SourceLine draft={draft} />
    </>
  );
}

function Cards({ draft }: { draft: PieceDraft }) {
  return (
    <>
      {draft.ideaCards.map((c, i) => (
        <div key={i} className="phone-card">
          <span className="phone-muted">
            Card {i + 1} of {draft.ideaCards.length}
          </span>
          <strong>{c.title}</strong>
          <p>{c.body}</p>
        </div>
      ))}
    </>
  );
}

function Quiz({ draft }: { draft: PieceDraft }) {
  return (
    <>
      <h3>Quiz</h3>
      {draft.quizQuestions.map((q, i) => (
        <div key={i} className="phone-card">
          <strong>{q.prompt}</strong>
          {q.options.map((o, k) => (
            <div key={k} className={`phone-option${k === q.correctIndex ? ' correct' : ''}`}>
              {o}
            </div>
          ))}
          <p className="phone-muted">{q.explanation}</p>
        </div>
      ))}
    </>
  );
}

export function CardsPreview({ draft }: { draft: PieceDraft }) {
  return (
    <div className="phone" aria-label="Cards session preview">
      <Header draft={draft} kind="cards" />
      <Cards draft={draft} />
      <Quiz draft={draft} />
      <p style={{ color: '#1f4fd8', fontWeight: 600 }}>Read the full summary →</p>
    </div>
  );
}

export function SummaryPreview({ draft }: { draft: PieceDraft }) {
  return (
    <div className="phone" aria-label="Summary session preview">
      <Header draft={draft} kind="summary" />
      <p style={{ fontSize: 18 }}>{draft.hook}</p>
      <h3>Key insights</h3>
      {draft.keyInsights.map((k, i) => (
        <div key={i}>
          <strong>{k.heading}</strong>
          <p>{k.body}</p>
        </div>
      ))}
      <h3>What you can do differently</h3>
      <p>{draft.applicationSection}</p>
      <div className="phone-card">
        <strong>{draft.oneLiner}</strong>
      </div>
      <h3>Idea cards</h3>
      <Cards draft={draft} />
      <Quiz draft={draft} />
    </div>
  );
}

export function PhonePreviews({ draft }: { draft: PieceDraft }) {
  return (
    <div className="previews">
      <div className="stack">
        <h2>Cards form (5-minute users)</h2>
        <CardsPreview draft={draft} />
      </div>
      <div className="stack">
        <h2>Summary form (10/15-minute users)</h2>
        <SummaryPreview draft={draft} />
      </div>
    </div>
  );
}
