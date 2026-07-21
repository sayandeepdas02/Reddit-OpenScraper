import { fetchPost } from '../api/reddit.api';
import { validate, postScraperInputSchema } from '../utils/validators';
import { logger } from '../utils/logger';
import { ScrapeResult } from '../types/common.types';
import { RedditPost, RedditComment, PostScraperOptions } from '../types/reddit.types';

// ---------------------------------------------------------------------------
// Post + Comments Scraper
// ---------------------------------------------------------------------------

export interface PostScrapeResult {
  post: RedditPost;
  comments: RedditComment[];
  commentCount: number;
}

/**
 * Scrape a single Reddit post and its comments.
 *
 * The post ID can be the bare ID (e.g. `abc123`) or the full name (`t3_abc123`).
 * The subreddit is optional but helps avoid redirects.
 */
export async function scrapePost(
  options: PostScraperOptions,
): Promise<ScrapeResult<PostScrapeResult>> {
  const start = Date.now();

  const input = validate(postScraperInputSchema, options);

  // Resolve subreddit — if not provided, we still need it for the URL.
  // Try to infer it by fetching with a placeholder subreddit that Reddit redirects.
  const subreddit = input.subreddit ?? 'r';

  logger.info(`Scraping post: ${input.postId}`, {
    subreddit,
    commentSort: input.commentSort,
    commentLimit: input.commentLimit,
    commentDepth: input.commentDepth,
  });

  const { post, comments } = await fetchPost(
    subreddit,
    input.postId,
    input.commentSort,
    input.commentLimit,
  );

  // Flatten comments for counting
  function countComments(comments: RedditComment[]): number {
    return comments.reduce(
      (acc, c) => acc + 1 + countComments(c.replies),
      0,
    );
  }

  const commentCount = countComments(comments);

  logger.info(`Post scraped: "${post.title}"`, {
    score: post.score,
    upvoteRatio: post.upvoteRatio,
    numComments: post.numComments,
    fetchedComments: commentCount,
  });

  return {
    data: { post, comments, commentCount },
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: post.permalink,
      itemCount: 1 + commentCount,
      truncated: commentCount < post.numComments,
      durationMs: Date.now() - start,
    },
  };
}

/**
 * Flatten a nested comment tree into a flat array (BFS order).
 */
export function flattenComments(comments: RedditComment[]): RedditComment[] {
  const result: RedditComment[] = [];
  const queue = [...comments];

  while (queue.length > 0) {
    const comment = queue.shift()!;
    result.push(comment);
    if (comment.replies.length > 0) {
      queue.push(...comment.replies);
    }
  }

  return result;
}

/**
 * Get top N comments by score from a comment tree.
 */
export function getTopComments(
  comments: RedditComment[],
  n: number,
): RedditComment[] {
  const flat = flattenComments(comments);
  return flat.sort((a, b) => b.score - a.score).slice(0, n);
}
