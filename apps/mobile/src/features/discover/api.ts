// Discover and search (T077–T080). Access rules (locked = Premium preview only) come from the
// server; the app only displays them.
import { GOALS, type GoalSlug } from '@insightvault/shared';

import { supabase } from '@/services/supabase';
import type { ReaderPiece } from '@/starter-content';

export interface PieceCard {
  id: string;
  slug: string;
  title: string;
  hook: string;
  tier: 'free' | 'premium';
  est_minutes: number | null;
  difficulty: string | null;
  source: ReaderPiece['source'];
  goals: { slug: GoalSlug; isPrimary: boolean }[];
  has_audio: boolean;
  locked: boolean;
  completed: boolean;
}

export interface SearchResult {
  results: PieceCard[];
  suggestions: string[];
}

function check<T>(res: { data: unknown; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

export const fetchDiscover = async () =>
  check<{ pieces: PieceCard[]; my_goals: GoalSlug[] }>(await supabase.rpc('discover_pieces'));

export const searchContent = async (query: string, goal: GoalSlug | null) =>
  check<SearchResult>(
    await supabase.rpc('search_content', { p_query: query, p_goal: goal ?? undefined }),
  );

export interface GoalSection {
  goal: (typeof GOALS)[number];
  mine: boolean;
  pieces: PieceCard[];
}

/** All 8 goals, the user's goals first (US6 scenario 1); a piece appears under each of its goals. */
export function groupByGoal(pieces: PieceCard[], myGoals: readonly GoalSlug[]): GoalSection[] {
  const sections = GOALS.map((goal) => ({
    goal,
    mine: myGoals.includes(goal.slug),
    pieces: pieces.filter((p) => p.goals.some((g) => g.slug === goal.slug)),
  }));
  return [...sections.filter((s) => s.mine), ...sections.filter((s) => !s.mine)];
}
