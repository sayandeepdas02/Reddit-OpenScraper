import { fetchTrendingSubreddits, fetchSubredditPosts } from '../api/reddit.api';
import { logger } from '../utils/logger';
import { ScrapeResult } from '../types/common.types';
import { TrendingSubreddit, RedditPost } from '../types/reddit.types';

// ---------------------------------------------------------------------------
// Trending Scraper
// ---------------------------------------------------------------------------

export interface TrendingResult {
  trendingSubreddits: TrendingSubreddit[];
  hotPostsPerSubreddit: Record<string, RedditPost[]>;
}

/**
 * Fetch Reddit's trending subreddits and optionally grab hot posts from each.
 */
export async function scrapeTrending(options: {
  /** Whether to also fetch hot posts from each trending subreddit */
  includeHotPosts?: boolean;
  /** Max posts to fetch per trending subreddit */
  postsPerSubreddit?: number;
} = {}): Promise<ScrapeResult<TrendingResult>> {
  const start = Date.now();
  const { includeHotPosts = true, postsPerSubreddit = 5 } = options;

  logger.info('Fetching trending subreddits');

  const trendingSubreddits = await fetchTrendingSubreddits();
  logger.info(`Found ${trendingSubreddits.length} trending subreddits`);

  const hotPostsPerSubreddit: Record<string, RedditPost[]> = {};

  if (includeHotPosts) {
    for (const trending of trendingSubreddits) {
      try {
        logger.debug(`Fetching hot posts from r/${trending.subredditName}`);
        const result = await fetchSubredditPosts(
          trending.subredditName,
          'hot',
          { limit: postsPerSubreddit },
        );
        hotPostsPerSubreddit[trending.subredditName] = result.items;
      } catch (error) {
        logger.warn(`Failed to fetch posts from r/${trending.subredditName}`, {
          error: (error as Error).message,
        });
        hotPostsPerSubreddit[trending.subredditName] = [];
      }
    }
  }

  const totalPosts = Object.values(hotPostsPerSubreddit).reduce(
    (acc, posts) => acc + posts.length,
    0,
  );

  return {
    data: { trendingSubreddits, hotPostsPerSubreddit },
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: 'https://www.reddit.com/api/trending_subreddits.json',
      itemCount: trendingSubreddits.length + totalPosts,
      truncated: false,
      durationMs: Date.now() - start,
    },
  };
}

/**
 * Fetch the hottest posts across multiple subreddits in parallel.
 * Useful for building a "multi-subreddit hot feed".
 */
export async function scrapeMultiSubredditHot(
  subreddits: string[],
  postsPerSubreddit = 10,
): Promise<ScrapeResult<Record<string, RedditPost[]>>> {
  const start = Date.now();

  logger.info(`Fetching hot posts from ${subreddits.length} subreddits`, {
    subreddits,
    postsPerSubreddit,
  });

  const entries = await Promise.allSettled(
    subreddits.map(async (sub) => {
      const result = await fetchSubredditPosts(sub, 'hot', {
        limit: postsPerSubreddit,
      });
      return [sub, result.items] as [string, RedditPost[]];
    }),
  );

  const feedBySubreddit: Record<string, RedditPost[]> = {};
  let totalPosts = 0;

  for (const entry of entries) {
    if (entry.status === 'fulfilled') {
      const [sub, posts] = entry.value;
      feedBySubreddit[sub] = posts;
      totalPosts += posts.length;
    } else {
      logger.warn('Failed to fetch hot posts for a subreddit', {
        reason: (entry.reason as Error).message,
      });
    }
  }

  return {
    data: feedBySubreddit,
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: 'multiple subreddits',
      itemCount: totalPosts,
      truncated: false,
      durationMs: Date.now() - start,
    },
  };
}
