import { searchReddit } from '../api/reddit.api';
import { autoPaginate } from '../utils/pagination';
import { validate, searchScraperInputSchema } from '../utils/validators';
import { logger } from '../utils/logger';
import { ScrapeResult } from '../types/common.types';
import { RedditPost, RedditSearchResult, SearchScraperOptions } from '../types/reddit.types';
import { TimeFilter } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Search Scraper
// ---------------------------------------------------------------------------

/**
 * Search Reddit for posts matching a query.
 *
 * Can be scoped to a specific subreddit or search all of Reddit.
 * Supports auto-pagination to collect more than 100 results.
 */
export async function scrapeSearch(
  options: SearchScraperOptions,
): Promise<ScrapeResult<RedditSearchResult>> {
  const start = Date.now();

  const input = validate(searchScraperInputSchema, options);
  const limit = input.limit ?? 25;
  const sort = input.sort ?? 'relevance';
  const query = input.query;

  logger.info(`Searching Reddit: "${query}"`, {
    subreddit: input.subreddit ?? 'all',
    sort,
    timeFilter: input.timeFilter,
    limit,
  });

  let posts: RedditPost[];
  const autoPaginateEnabled = limit > 100;

  if (autoPaginateEnabled) {
    posts = await autoPaginate<RedditPost>({
      maxItems: limit,
      label: `search:${query}`,
      fetchPage: async (after) => {
        return searchReddit(query, {
          subreddit: input.subreddit,
          sort,
          t: input.timeFilter as TimeFilter,
          limit: 100,
          after: after ?? undefined,
          type: input.type,
        });
      },
    });
  } else {
    const result = await searchReddit(query, {
      subreddit: input.subreddit,
      sort,
      t: input.timeFilter as TimeFilter,
      limit: Math.min(limit, 100),
      after: input.after,
      type: input.type,
    });
    posts = result.items;
  }

  logger.info(`Search returned ${posts.length} posts for "${query}"`);

  const searchResult: RedditSearchResult = {
    query,
    subreddit: input.subreddit ?? null,
    sort,
    timeFilter: input.timeFilter as TimeFilter,
    posts,
  };

  return {
    data: searchResult,
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: input.subreddit
        ? `https://www.reddit.com/r/${input.subreddit}/search.json?q=${encodeURIComponent(query)}`
        : `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}`,
      itemCount: posts.length,
      truncated: posts.length >= limit,
      durationMs: Date.now() - start,
    },
  };
}

// ---------------------------------------------------------------------------
// Multi-query bulk search
// ---------------------------------------------------------------------------

/**
 * Run multiple search queries in series and merge results.
 * Deduplicates posts by post ID.
 */
export async function bulkSearch(
  queries: string[],
  options: Omit<SearchScraperOptions, 'query'> = {},
): Promise<ScrapeResult<{ results: RedditSearchResult[]; allPosts: RedditPost[] }>> {
  const start = Date.now();
  const results: RedditSearchResult[] = [];
  const seen = new Set<string>();
  const allPosts: RedditPost[] = [];

  for (const query of queries) {
    logger.info(`Bulk search: "${query}" (${queries.indexOf(query) + 1}/${queries.length})`);
    const result = await scrapeSearch({ ...options, query });
    results.push(result.data);

    for (const post of result.data.posts) {
      if (!seen.has(post.id)) {
        seen.add(post.id);
        allPosts.push(post);
      }
    }
  }

  logger.info(`Bulk search complete: ${allPosts.length} unique posts across ${queries.length} queries`);

  return {
    data: { results, allPosts },
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: 'https://www.reddit.com/search.json',
      itemCount: allPosts.length,
      truncated: false,
      durationMs: Date.now() - start,
    },
  };
}
