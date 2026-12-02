// Draft model for the CMS editor (T029). Pure functions only: unit-tested in tests/content.test.ts.
import {
  contentPieceSchema,
  countWords,
  TEMPLATE_RULES,
  type ContentFormat,
  type ContentStatus,
  type ContentTier,
  type Difficulty,
  type GoalSlug,
  type NarratorType,
} from '@insightvault/shared';

export interface QuizDraft {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

/** What the editor edits. Looser than ContentPieceInput: drafts may be incomplete. */
export interface PieceDraft {
  title: string;
  slug: string;
  hook: string;
  keyInsights: { heading: string; body: string }[];
  applicationSection: string;
  oneLiner: string;
  /** `id` is set for cards loaded from the server; it keeps saved cards linked across edits. */
  ideaCards: { id?: string; title: string; body: string }[];
  quizQuestions: QuizDraft[];
  flashcardPoints: { front: string; back: string }[];
  source: { type: 'book'; title: string; author: string } | { type: 'original' };
  goals: { slug: GoalSlug; isPrimary: boolean }[];
  topics: string[];
  difficulty: Difficulty | null;
  estMinutes: number | null;
  formats: ContentFormat[];
  tier: ContentTier;
  aiAssisted: boolean;
}

export interface AudioAsset {
  id: string;
  storagePath: string;
  durationSec: number;
  narratorType: NarratorType;
}

/** get_piece_payload() result: the draft plus read-only workflow fields. */
export interface PiecePayload extends PieceDraft {
  id: string;
  status: ContentStatus;
  authorId: string | null;
  contentUpdatedAt: string;
  publishAt: string | null;
  publishedAt: string | null;
  audio: AudioAsset[];
}

export interface FieldError {
  path: string;
  message: string;
}

export const STATUS_LABELS: Record<ContentStatus, string> = {
  draft: 'Draft',
  in_review: 'In review',
  approved: 'Approved',
  scheduled: 'Scheduled',
  published: 'Published',
  unpublished: 'Unpublished',
};

export function emptyDraft(): PieceDraft {
  return {
    title: '',
    slug: '',
    hook: '',
    keyInsights: Array.from({ length: TEMPLATE_RULES.keyInsights.min }, () => ({
      heading: '',
      body: '',
    })),
    applicationSection: '',
    oneLiner: '',
    ideaCards: Array.from({ length: TEMPLATE_RULES.ideaCards.min }, () => ({
      title: '',
      body: '',
    })),
    quizQuestions: Array.from({ length: TEMPLATE_RULES.quizQuestions.min }, () => emptyQuestion()),
    flashcardPoints: Array.from({ length: TEMPLATE_RULES.flashcardPoints.min }, () => ({
      front: '',
      back: '',
    })),
    source: { type: 'book', title: '', author: '' },
    goals: [],
    topics: [],
    difficulty: null,
    estMinutes: null,
    formats: ['text'],
    tier: 'free',
    aiAssisted: false,
  };
}

/** The editable part of a loaded piece. */
export function toDraft(p: PiecePayload): PieceDraft {
  return {
    title: p.title,
    slug: p.slug,
    hook: p.hook,
    keyInsights: p.keyInsights,
    applicationSection: p.applicationSection,
    oneLiner: p.oneLiner,
    ideaCards: p.ideaCards,
    quizQuestions: p.quizQuestions,
    flashcardPoints: p.flashcardPoints,
    source: p.source,
    goals: p.goals,
    topics: p.topics,
    difficulty: p.difficulty,
    estMinutes: p.estMinutes,
    formats: p.formats,
    tier: p.tier,
    aiAssisted: p.aiAssisted,
  };
}

export function emptyQuestion(): QuizDraft {
  return { prompt: '', options: ['', '', ''], correctIndex: 0, explanation: '' };
}

/** Lowercase, hyphen-separated slug from a title. */
export function slugify(title: string): string {
  return title
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');
}

/** Validates a draft against the Content Template; paths match the SQL publish_errors paths. */
export function validateDraft(draft: PieceDraft): FieldError[] {
  const result = contentPieceSchema.safeParse({
    ...draft,
    difficulty: draft.difficulty ?? undefined,
    estMinutes: draft.estMinutes ?? undefined,
  });
  if (result.success) return [];
  return result.error.issues.map((issue) => ({
    path: issue.path.join('.'),
    message: issue.message,
  }));
}

/** Errors for exactly this path, or for anything below it when `nested` is set. */
export function errorsAt(errors: readonly FieldError[], path: string, nested = false): string[] {
  return errors
    .filter((e) => e.path === path || (nested && e.path.startsWith(`${path}.`)))
    .map((e) => e.message);
}

/** Merges client (zod) and server (publish_errors) errors without duplicates. */
export function mergeErrors(...lists: readonly FieldError[][]): FieldError[] {
  const seen = new Set<string>();
  const out: FieldError[] = [];
  for (const e of lists.flat()) {
    const k = `${e.path}\u0000${e.message}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(e);
    }
  }
  return out;
}

export function wordCountLabel(body: string): { count: number; ok: boolean } {
  const count = countWords(body);
  const { min, max } = TEMPLATE_RULES.ideaCardWords;
  return { count, ok: count >= min && count <= max };
}

/** Moves item at `from` to `to` (both clamped), returning a new array. */
export function move<T>(items: readonly T[], from: number, to: number): T[] {
  const next = [...items];
  const target = Math.max(0, Math.min(next.length - 1, to));
  const [item] = next.splice(from, 1);
  if (item === undefined) return next;
  next.splice(target, 0, item);
  return next;
}

/** Editing is locked for published pieces (0006_publish_validation.sql). */
export const isLocked = (status: ContentStatus) => status === 'published';
