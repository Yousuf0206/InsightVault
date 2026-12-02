import { describe, expect, it } from 'vitest';
import { contentPieceSchema, countWords, type ContentPieceInput } from '../src/content-schema';

const words = (n: number, w = 'word') => Array.from({ length: n }, () => w).join(' ');

function validPiece(): ContentPieceInput {
  return {
    title: 'Deep Work',
    slug: 'deep-work',
    hook: 'Most of your workday is shallow. Here is how to get the deep hours back.',
    keyInsights: Array.from({ length: 4 }, (_, i) => ({
      heading: `Insight ${i + 1}`,
      body: 'A non-obvious point explained clearly.',
    })),
    applicationSection: 'Block two 90-minute focus sessions on your calendar this week.',
    oneLiner: 'Protect focus like you protect money.',
    ideaCards: Array.from({ length: 5 }, (_, i) => ({ title: `Card ${i + 1}`, body: words(50) })),
    quizQuestions: Array.from({ length: 3 }, (_, i) => ({
      prompt: `Question ${i + 1}?`,
      options: ['A', 'B', 'C'],
      correctIndex: 0,
      explanation: 'Because A applies the idea.',
    })),
    flashcardPoints: Array.from({ length: 5 }, (_, i) => ({
      front: `Front ${i}`,
      back: `Back ${i}`,
    })),
    source: { type: 'book', title: 'Deep Work', author: 'Cal Newport' },
    goals: [
      { slug: 'productivity', isPrimary: true },
      { slug: 'mental-clarity', isPrimary: false },
    ],
    topics: ['focus'],
    difficulty: 'beginner',
    estMinutes: 8,
    formats: ['text'],
    tier: 'free',
    aiAssisted: false,
  };
}

function issuePaths(input: unknown): string[] {
  const result = contentPieceSchema.safeParse(input);
  return result.success ? [] : result.error.issues.map((i) => i.path.join('.'));
}

describe('countWords', () => {
  it('counts whitespace-separated words and ignores extra spaces', () => {
    expect(countWords('  one two\nthree\tfour  ')).toBe(4);
    expect(countWords('')).toBe(0);
  });
});

describe('contentPieceSchema', () => {
  it('accepts a valid piece', () => {
    expect(issuePaths(validPiece())).toEqual([]);
  });

  it('accepts an original-analysis source without author', () => {
    const p = validPiece();
    p.source = { type: 'original' };
    expect(issuePaths(p)).toEqual([]);
  });

  it.each([
    ['hook', (p: ContentPieceInput) => (p.hook = '  ')],
    ['applicationSection', (p: ContentPieceInput) => (p.applicationSection = '')],
    ['oneLiner', (p: ContentPieceInput) => (p.oneLiner = '')],
  ])('requires %s', (field, mutate) => {
    const p = validPiece();
    mutate(p);
    expect(issuePaths(p)).toContain(field);
  });

  it.each([
    ['keyInsights', 3, 8],
    ['ideaCards', 4, 8],
    ['quizQuestions', 2, 6],
    ['flashcardPoints', 4, 11],
  ] as const)('enforces %s count bounds', (field, tooFew, tooMany) => {
    for (const n of [tooFew, tooMany]) {
      const p = validPiece();
      const template = p[field][0];
      (p as Record<string, unknown>)[field] = Array.from({ length: n }, () => template);
      expect(issuePaths(p)).toContain(field);
    }
  });

  it('rejects an idea card under 40 words and points at that card', () => {
    const p = validPiece();
    p.ideaCards[2]!.body = words(39);
    expect(issuePaths(p)).toContain('ideaCards.2.body');
  });

  it('rejects an idea card over 60 words', () => {
    const p = validPiece();
    p.ideaCards[0]!.body = words(61);
    expect(issuePaths(p)).toContain('ideaCards.0.body');
  });

  it('accepts idea cards at exactly 40 and 60 words', () => {
    const p = validPiece();
    p.ideaCards[0]!.body = words(40);
    p.ideaCards[1]!.body = words(60);
    expect(issuePaths(p)).toEqual([]);
  });

  it('rejects quiz questions with fewer than 3 or more than 4 options', () => {
    const p = validPiece();
    p.quizQuestions[0]!.options = ['A', 'B'];
    p.quizQuestions[1]!.options = ['A', 'B', 'C', 'D', 'E'];
    const paths = issuePaths(p);
    expect(paths).toContain('quizQuestions.0.options');
    expect(paths).toContain('quizQuestions.1.options');
  });

  it('rejects a correct index outside the options', () => {
    const p = validPiece();
    p.quizQuestions[0]!.correctIndex = 3;
    expect(issuePaths(p)).toContain('quizQuestions.0.correctIndex');
  });

  it('requires an explanation for each quiz question', () => {
    const p = validPiece();
    p.quizQuestions[0]!.explanation = '';
    expect(issuePaths(p)).toContain('quizQuestions.0.explanation');
  });

  it('requires book title and author for a book source', () => {
    const p = validPiece();
    p.source = { type: 'book', title: '', author: '' };
    const paths = issuePaths(p);
    expect(paths).toContain('source.title');
    expect(paths).toContain('source.author');
  });

  it('requires a source reference', () => {
    const p = validPiece() as Partial<ContentPieceInput>;
    delete p.source;
    expect(issuePaths(p)).toContain('source');
  });

  it('requires exactly one primary goal', () => {
    const none = validPiece();
    none.goals = [{ slug: 'productivity', isPrimary: false }];
    expect(issuePaths(none)).toContain('goals');

    const two = validPiece();
    two.goals = [
      { slug: 'productivity', isPrimary: true },
      { slug: 'leadership', isPrimary: true },
    ];
    expect(issuePaths(two)).toContain('goals');
  });

  it('rejects unknown and duplicate goals', () => {
    const p = validPiece();
    p.goals = [
      { slug: 'productivity', isPrimary: true },
      { slug: 'productivity', isPrimary: false },
    ];
    expect(issuePaths(p)).toContain('goals');
    expect(
      issuePaths({ ...validPiece(), goals: [{ slug: 'astrology', isPrimary: true }] }),
    ).toContain('goals.0.slug');
  });

  it('requires a positive whole-number estimated reading time', () => {
    for (const estMinutes of [0, -1, 2.5, undefined]) {
      expect(issuePaths({ ...validPiece(), estMinutes })).toContain('estMinutes');
    }
  });

  it('requires difficulty, at least one format and a tier', () => {
    expect(issuePaths({ ...validPiece(), difficulty: undefined })).toContain('difficulty');
    expect(issuePaths({ ...validPiece(), formats: [] })).toContain('formats');
    expect(issuePaths({ ...validPiece(), tier: 'gold' })).toContain('tier');
  });
});
