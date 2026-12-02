// T048: one bundled starter piece per goal, so onboarding's first session works offline
// (FR-046). Generated from published CMS content by scripts/export-starter-content.sql and
// matched to server content by slug. The current pieces are the dev seed; regenerate from the
// launch library before release (T117).
import type { GoalSlug } from '@insightvault/shared';

import pieces from './pieces.json';

export interface ReaderPiece {
  slug: string;
  title: string;
  hook: string;
  keyInsights: { heading: string; body: string }[];
  applicationSection: string;
  oneLiner: string;
  /** `id` is set for cards loaded from the server; it keeps saved cards linked across edits. */
  ideaCards: { id?: string; title: string; body: string }[];
  quizQuestions: { prompt: string; options: string[]; correctIndex: number; explanation: string }[];
  source: { type: 'book'; title: string; author: string } | { type: 'original' };
  goals: { slug: GoalSlug; isPrimary: boolean }[];
  topics: string[];
  difficulty: string | null;
  estMinutes: number;
  tier: 'free' | 'premium';
}

export const STARTER_PIECES = pieces as unknown as Record<GoalSlug, ReaderPiece>;

/** The first session uses the starter piece of the user's first-chosen goal. */
export function starterPieceFor(goals: readonly GoalSlug[]): ReaderPiece {
  const goal = goals[0];
  if (!goal) throw new Error('Choose at least one goal first');
  return STARTER_PIECES[goal];
}
