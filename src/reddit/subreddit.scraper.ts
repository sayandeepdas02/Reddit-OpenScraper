import { fetchSubredditPosts, fetchSubredditInfo } from '../api/reddit.api';
import { autoPaginate } from '../utils/pagination';
import { validate, subredditScraperInputSchema } from '../utils/validators';
import { logger } from '../utils/logger';
import { ScrapeResult } from '../types/common.types';
import { RedditPost, Subreddit, SubredditScraperOptions } from '../types/reddit.types';
import { SubredditSort, TimeFilter } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Subreddit Scraper
// ---------------------------------------------------------------------------

export interface SubredditScrapeResult {
  subreddit: Subreddit;
  posts: RedditPost[];
}

/**
 * Scrape posts from a subreddit.
 *
 * Supports auto-pagination to collect more than 100 posts across multiple
 * Reddit API requests.
 */
export async function scrapeSubreddit(
  options: SubredditScraperOptions,
): Promise<ScrapeResult<SubredditScrapeResult>> {
  const start = Date.now();

  const input = validate(subredditScraperInputSchema, options);

  logger.info(`Scraping r/${input.subreddit}`, {
    sort: input.sort,
    timeFilter: input.timeFilter,
    limit: input.limit,
    autoPaginate: input.autoPaginate,
  });

  // Fetch subreddit metadata
  const subreddit = await fetchSubredditInfo(input.subreddit);
  logger.info(`Subreddit: ${subreddit.title}`, {
    subscribers: subreddit.subscribers,
    activeAccounts: subreddit.activeAccounts,
  });

  let posts: RedditPost[];
  const limit = input.limit ?? 25;
  const sort = (input.sort ?? 'hot') as SubredditSort;

  if (input.autoPaginate && limit > 100) {
    // Auto-paginate to collect more than one page
    posts = await autoPaginate<RedditPost>({
      maxItems: limit,
      label: `r/${input.subreddit}`,
      fetchPage: async (after) => {
        return fetchSubredditPosts(input.subreddit, sort, {
          limit: 100, // max per page
          after: after ?? undefined,
          t: input.timeFilter as TimeFilter,
        });
      },
    });
  } else {
    const result = await fetchSubredditPosts(
      input.subreddit,
      sort,
      {
        limit: Math.min(limit, 100),
        after: input.after,
        before: input.before,
        t: input.timeFilter as TimeFilter,
      },
    );
    posts = result.items;
  }

  logger.info(`Collected ${posts.length} posts from r/${input.subreddit}`);

  return {
    data: { subreddit, posts },
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: `https://www.reddit.com/r/${input.subreddit}/${sort}.json`,
      itemCount: posts.length,
      truncated: posts.length >= limit,
      durationMs: Date.now() - start,
    },
  };
}

/**
 * Fetch subreddit metadata only (no posts).
 */
export async function getSubredditInfo(subreddit: string): Promise<ScrapeResult<Subreddit>> {
  const start = Date.now();
  const validSubreddit = validate(subredditScraperInputSchema, { subreddit }).subreddit;
  const info = await fetchSubredditInfo(validSubreddit);

  return {
    data: info,
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: `https://www.reddit.com/r/${validSubreddit}/about.json`,
      itemCount: 1,
      truncated: false,
      durationMs: Date.now() - start,
    },
  };
}
