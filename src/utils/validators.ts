import { z } from 'zod';
import { SUBREDDIT_SORTS, TIME_FILTERS, SEARCH_SORTS } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Validation schemas
// ---------------------------------------------------------------------------

/** Validates a subreddit name (letters, digits, underscores, hyphens; 2–21 chars) */
export const subredditNameSchema = z
  .string()
  .min(2, 'Subreddit name must be at least 2 characters')
  .max(21, 'Subreddit name must be at most 21 characters')
  .regex(
    /^[A-Za-z0-9_-]+$/,
    'Subreddit name can only contain letters, digits, underscores, and hyphens',
  )
  .transform((s) => s.toLowerCase().replace(/^r\//, ''));

/** Validates a Reddit username (letters, digits, underscores, hyphens; 3–20 chars) */
export const usernameSchema = z
  .string()
  .min(3, 'Username must be at least 3 characters')
  .max(20, 'Username must be at most 20 characters')
  .regex(
    /^[A-Za-z0-9_-]+$/,
    'Username can only contain letters, digits, underscores, and hyphens',
  )
  .transform((s) => s.replace(/^u\//, ''));

/** Validates a Reddit post ID (base36, 5–8 chars) */
export const postIdSchema = z
  .string()
  .min(1, 'Post ID cannot be empty')
  .regex(/^[a-z0-9]+$/i, 'Post ID must be alphanumeric')
  .transform((s) => s.replace(/^t3_/, '').toLowerCase());

/** Validates a search query */
export const searchQuerySchema = z
  .string()
  .min(1, 'Search query cannot be empty')
  .max(512, 'Search query must be at most 512 characters')
  .trim();

/** Validates a pagination limit */
export const limitSchema = z.coerce
  .number()
  .int()
  .positive()
  .max(1000, 'Limit cannot exceed 1000')
  .default(25);

/** Validates a subreddit sort */
export const subredditSortSchema = z.enum(SUBREDDIT_SORTS).default('hot');

/** Validates a search sort */
export const searchSortSchema = z.enum(SEARCH_SORTS).default('relevance');

/** Validates a time filter */
export const timeFilterSchema = z.enum(TIME_FILTERS).default('week');

// ---------------------------------------------------------------------------
// Composite input schemas
// ---------------------------------------------------------------------------

export const subredditScraperInputSchema = z.object({
  subreddit: subredditNameSchema,
  sort: subredditSortSchema,
  timeFilter: timeFilterSchema,
  limit: limitSchema,
  after: z.string().optional(),
  before: z.string().optional(),
  autoPaginate: z.boolean().default(false),
  includeComments: z.boolean().default(false),
});

export const postScraperInputSchema = z.object({
  postId: postIdSchema,
  subreddit: subredditNameSchema.optional(),
  commentLimit: limitSchema,
  commentDepth: z.coerce.number().int().min(1).max(10).default(5),
  commentSort: z
    .enum(['confidence', 'top', 'new', 'controversial', 'old', 'qa'])
    .default('top'),
});

export const userScraperInputSchema = z.object({
  username: usernameSchema,
  includeComments: z.boolean().default(true),
  includePosts: z.boolean().default(true),
  limit: limitSchema,
  after: z.string().optional(),
  sort: z.enum(['hot', 'new', 'top', 'controversial']).default('new'),
  timeFilter: timeFilterSchema,
});

export const searchScraperInputSchema = z.object({
  query: searchQuerySchema,
  subreddit: subredditNameSchema.optional(),
  sort: searchSortSchema,
  timeFilter: timeFilterSchema,
  limit: limitSchema,
  after: z.string().optional(),
  type: z.enum(['link', 'comment', 'sr']).optional(),
});

// ---------------------------------------------------------------------------
// Type helpers
// ---------------------------------------------------------------------------
export type SubredditScraperInput = z.infer<typeof subredditScraperInputSchema>;
export type PostScraperInput = z.infer<typeof postScraperInputSchema>;
export type UserScraperInput = z.infer<typeof userScraperInputSchema>;
export type SearchScraperInput = z.infer<typeof searchScraperInputSchema>;

// ---------------------------------------------------------------------------
// Validate helper — throws with a human-readable message on failure
// ---------------------------------------------------------------------------
export function validate<T>(schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    const messages = result.error.errors
      .map((e) => `${e.path.join('.')}: ${e.message}`)
      .join(', ');
    throw new Error(`Validation error — ${messages}`);
  }
  return result.data;
}
