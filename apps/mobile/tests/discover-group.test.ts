// T078: Discover grouping — all 8 goals, the user's goals first, pieces under each of their goals.
import { describe, expect, it, jest } from '@jest/globals';

import { groupByGoal, type PieceCard } from '../src/features/discover/api';

jest.mock('@/services/supabase', () => ({ supabase: {} }));

const piece = (id: string, goals: string[]): PieceCard =>
  ({
    id,
    goals: goals.map((slug, i) => ({ slug, isPrimary: i === 0 })),
  }) as unknown as PieceCard;

describe('groupByGoal', () => {
  const pieces = [piece('a', ['leadership']), piece('b', ['productivity', 'leadership'])];

  it('lists all 8 goals with the user’s goals first, in goal order', () => {
    const sections = groupByGoal(pieces, ['leadership', 'confidence']);
    expect(sections).toHaveLength(8);
    expect(sections.slice(0, 2).map((s) => s.goal.slug)).toEqual(['confidence', 'leadership']);
    expect(sections.slice(0, 2).every((s) => s.mine)).toBe(true);
    expect(sections[2]!.goal.slug).toBe('productivity');
  });

  it('shows a piece under every goal it is tagged with', () => {
    const sections = groupByGoal(pieces, []);
    const ids = (slug: string) =>
      sections.find((s) => s.goal.slug === slug)!.pieces.map((p) => p.id);
    expect(ids('leadership')).toEqual(['a', 'b']);
    expect(ids('productivity')).toEqual(['b']);
    expect(ids('creativity')).toEqual([]);
  });
});
