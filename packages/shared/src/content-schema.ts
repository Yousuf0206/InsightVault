// Content Template schema (FR-012, FR-013). The CMS validates with this before submit/publish,
// and the SQL `can_publish(piece_id)` function (T032) mirrors the same rules server-side.
// Keep the two in sync: any rule changed here must change in supabase/migrations/0006_publish_validation.sql.
import { z } from 'zod';
import {
  CONTENT_FORMATS,
  CONTENT_TIERS,
  DIFFICULTIES,
  GOAL_SLUGS,
  type GoalSlug,
} from './constants';

export const TEMPLATE_RULES = {
  keyInsights: { min: 4, max: 7 },
  ideaCards: { min: 5, max: 7 },
  ideaCardWords: { min: 40, max: 60 },
  quizQuestions: { min: 3, max: 5 },
  quizOptions: { min: 3, max: 4 },
  flashcardPoints: { min: 5, max: 10 },
} as const;

/** Whitespace-separated word count, as shown live in the CMS editor. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

const required = (label: string) => z.string().trim().min(1, `${label} is required`);

const countRange = (label: string, { min, max }: { min: number; max: number }) =>
  `${label}: ${min}–${max} required`;

export const keyInsightSchema = z.object({
  heading: required('Heading'),
  body: required('Body'),
});

export const ideaCardSchema = z.object({
  title: required('Title'),
  body: z.string().refine(
    (body) => {
      const n = countWords(body);
      return n >= TEMPLATE_RULES.ideaCardWords.min && n <= TEMPLATE_RULES.ideaCardWords.max;
    },
    {
      message: `Idea card must be ${TEMPLATE_RULES.ideaCardWords.min}–${TEMPLATE_RULES.ideaCardWords.max} words`,
    },
  ),
});

export const quizQuestionSchema = z
  .object({
    prompt: required('Question'),
    options: z
      .array(required('Option'))
      .min(TEMPLATE_RULES.quizOptions.min, countRange('Options', TEMPLATE_RULES.quizOptions))
      .max(TEMPLATE_RULES.quizOptions.max, countRange('Options', TEMPLATE_RULES.quizOptions)),
    correctIndex: z.number().int().min(0),
    explanation: required('Explanation'),
  })
  .superRefine((q, ctx) => {
    if (q.correctIndex >= q.options.length) {
      ctx.addIssue({
        code: 'custom',
        path: ['correctIndex'],
        message: 'Correct answer must be one of the options',
      });
    }
  });

export const flashcardPointSchema = z.object({
  front: required('Front'),
  back: required('Back'),
});

/** FR-016: a book (title + author) or "Original analysis". */
export const sourceSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('book'), title: required('Book title'), author: required('Author') }),
  z.object({ type: z.literal('original') }),
]);

export const pieceGoalSchema = z.object({
  slug: z.enum(GOAL_SLUGS as unknown as [GoalSlug, ...GoalSlug[]]),
  isPrimary: z.boolean(),
});

export const contentPieceSchema = z.object({
  title: required('Title'),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must be lowercase words separated by hyphens'),
  hook: required('Hook'),
  keyInsights: z
    .array(keyInsightSchema)
    .min(TEMPLATE_RULES.keyInsights.min, countRange('Key insights', TEMPLATE_RULES.keyInsights))
    .max(TEMPLATE_RULES.keyInsights.max, countRange('Key insights', TEMPLATE_RULES.keyInsights)),
  applicationSection: required('What You Can Do Differently'),
  oneLiner: required('One-liner takeaway'),
  ideaCards: z
    .array(ideaCardSchema)
    .min(TEMPLATE_RULES.ideaCards.min, countRange('Idea cards', TEMPLATE_RULES.ideaCards))
    .max(TEMPLATE_RULES.ideaCards.max, countRange('Idea cards', TEMPLATE_RULES.ideaCards)),
  quizQuestions: z
    .array(quizQuestionSchema)
    .min(
      TEMPLATE_RULES.quizQuestions.min,
      countRange('Quiz questions', TEMPLATE_RULES.quizQuestions),
    )
    .max(
      TEMPLATE_RULES.quizQuestions.max,
      countRange('Quiz questions', TEMPLATE_RULES.quizQuestions),
    ),
  flashcardPoints: z
    .array(flashcardPointSchema)
    .min(
      TEMPLATE_RULES.flashcardPoints.min,
      countRange('Flashcard points', TEMPLATE_RULES.flashcardPoints),
    )
    .max(
      TEMPLATE_RULES.flashcardPoints.max,
      countRange('Flashcard points', TEMPLATE_RULES.flashcardPoints),
    ),
  source: sourceSchema,
  goals: z
    .array(pieceGoalSchema)
    .min(1, 'At least one goal is required')
    .superRefine((goals, ctx) => {
      if (goals.filter((g) => g.isPrimary).length !== 1) {
        ctx.addIssue({ code: 'custom', message: 'Exactly one goal must be primary' });
      }
      if (new Set(goals.map((g) => g.slug)).size !== goals.length) {
        ctx.addIssue({ code: 'custom', message: 'Each goal can be tagged only once' });
      }
    }),
  topics: z.array(z.string().trim().min(1)).default([]),
  difficulty: z.enum(DIFFICULTIES),
  estMinutes: z.number().int('Whole minutes only').positive('Estimated reading time is required'),
  formats: z.array(z.enum(CONTENT_FORMATS)).min(1, 'At least one format is required'),
  tier: z.enum(CONTENT_TIERS),
  aiAssisted: z.boolean(),
});

/** Shape the CMS edits. Validation-only: the schema does not check review/approval (see can_publish). */
export type ContentPieceInput = z.input<typeof contentPieceSchema>;
export type ContentPiece = z.output<typeof contentPieceSchema>;
