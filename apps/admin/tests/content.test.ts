import { describe, expect, it } from 'vitest';

import {
  emptyDraft,
  errorsAt,
  mergeErrors,
  move,
  slugify,
  validateDraft,
  wordCountLabel,
  type PieceDraft,
} from '../lib/content';

const words = (n: number) => Array.from({ length: n }, () => 'word').join(' ');

function completeDraft(): PieceDraft {
  const d = emptyDraft();
  d.title = 'Deep Work';
  d.slug = 'deep-work';
  d.hook = 'Hook';
  d.applicationSection = 'Do this';
  d.oneLiner = 'One-liner';
  d.keyInsights = d.keyInsights.map((_, i) => ({ heading: `H${i}`, body: 'Body' }));
  d.ideaCards = d.ideaCards.map((_, i) => ({ title: `C${i}`, body: words(45) }));
  d.quizQuestions = d.quizQuestions.map((_, i) => ({
    prompt: `Q${i}`,
    options: ['a', 'b', 'c'],
    correctIndex: 1,
    explanation: 'Because',
  }));
  d.flashcardPoints = d.flashcardPoints.map((_, i) => ({ front: `F${i}`, back: `B${i}` }));
  d.source = { type: 'original' };
  d.goals = [{ slug: 'productivity', isPrimary: true }];
  d.difficulty = 'beginner';
  d.estMinutes = 7;
  return d;
}

describe('emptyDraft', () => {
  it('starts with the minimum number of each template section', () => {
    const d = emptyDraft();
    expect(d.keyInsights).toHaveLength(4);
    expect(d.ideaCards).toHaveLength(5);
    expect(d.quizQuestions).toHaveLength(3);
    expect(d.flashcardPoints).toHaveLength(5);
  });
});

describe('validateDraft', () => {
  it('accepts a complete draft', () => {
    expect(validateDraft(completeDraft())).toEqual([]);
  });

  it('reports missing metadata as the SQL paths do', () => {
    const d = completeDraft();
    d.difficulty = null;
    d.estMinutes = null;
    const paths = validateDraft(d).map((e) => e.path);
    expect(paths).toContain('difficulty');
    expect(paths).toContain('estMinutes');
  });

  it('flags the specific idea card that is too short', () => {
    const d = completeDraft();
    d.ideaCards[3]!.body = words(12);
    expect(validateDraft(d).map((e) => e.path)).toEqual(['ideaCards.3.body']);
  });

  it('flags an empty new draft on many fields', () => {
    expect(validateDraft(emptyDraft()).length).toBeGreaterThan(10);
  });
});

describe('errorsAt', () => {
  const errors = [
    { path: 'ideaCards', message: 'count' },
    { path: 'ideaCards.1.body', message: 'words' },
    { path: 'hook', message: 'required' },
  ];
  it('matches an exact path', () => {
    expect(errorsAt(errors, 'ideaCards')).toEqual(['count']);
  });
  it('includes nested paths when asked', () => {
    expect(errorsAt(errors, 'ideaCards', true)).toEqual(['count', 'words']);
  });
  it('does not match a path that only shares a prefix', () => {
    expect(errorsAt([{ path: 'ideaCards.10.body', message: 'x' }], 'ideaCards.1', true)).toEqual(
      [],
    );
  });
});

describe('mergeErrors', () => {
  it('drops duplicates across client and server lists', () => {
    const a = [{ path: 'hook', message: 'Hook is required' }];
    const b = [
      { path: 'hook', message: 'Hook is required' },
      { path: 'review', message: 'Needs approval' },
    ];
    expect(mergeErrors(a, b)).toHaveLength(2);
  });
});

describe('slugify', () => {
  it.each([
    ['Deep Work', 'deep-work'],
    ['  Money & Career: 101!  ', 'money-and-career-101'],
    ['Café Crème', 'cafe-creme'],
    ['---', ''],
  ])('%s → %s', (input, expected) => {
    expect(slugify(input)).toBe(expected);
  });
});

describe('wordCountLabel', () => {
  it('marks counts inside 40–60 as ok', () => {
    expect(wordCountLabel(words(40))).toEqual({ count: 40, ok: true });
    expect(wordCountLabel(words(61))).toEqual({ count: 61, ok: false });
  });
});

describe('move', () => {
  it('reorders without mutating the input', () => {
    const input = ['a', 'b', 'c'];
    expect(move(input, 0, 2)).toEqual(['b', 'c', 'a']);
    expect(input).toEqual(['a', 'b', 'c']);
  });
  it('clamps the target index', () => {
    expect(move(['a', 'b'], 1, -5)).toEqual(['b', 'a']);
  });
});
