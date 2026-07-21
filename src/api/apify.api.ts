import { runApifyActor } from '../clients/apify.client';
import { APIFY_ACTORS } from '../constants/reddit.constants';
import { logger } from '../utils/logger';
import {
  TrudaxRedditScraperInput,
  AgentxSubredditScraperInput,
  AgentxRedditSearcherInput,
  AgentxSubredditSubscribersInput,
  ApifyRedditPost,
  ApifyRedditComment,
  ApifyRunResult,
} from '../types/apify.types';

// ---------------------------------------------------------------------------
// Apify actor API wrappers
// ---------------------------------------------------------------------------

/**
 * trudax/reddit-scraper — unlimited Reddit scraping
 * Supports: posts, comments, communities, users
 */
export async function runTrudaxRedditScraper(
  input: TrudaxRedditScraperInput,
): Promise<ApifyRunResult<ApifyRedditPost>> {
  logger.info('Running trudax/reddit-scraper', {
    subreddits: input.subreddits,
    searches: input.searches,
    maxItems: input.maxItems,
  });

  return runApifyActor<ApifyRedditPost>({
    actorId: APIFY_ACTORS.REDDIT_SCRAPER,
    input: {
      ...input,
      proxyConfig: input.proxyConfig ?? { useApifyProxy: true },
    },
  });
}

/**
 * agentx/subreddit-scraper — subreddit posts + insights
 */
export async function runAgentxSubredditScraper(
  input: AgentxSubredditScraperInput,
): Promise<ApifyRunResult<ApifyRedditPost>> {
  logger.info('Running agentx/subreddit-scraper', {
    subreddits: input.subreddits,
    maxPostsPerSubreddit: input.maxPostsPerSubreddit,
  });

  return runApifyActor<ApifyRedditPost>({
    actorId: APIFY_ACTORS.SUBREDDIT_SCRAPER,
    input: {
      ...input,
      proxyConfig: input.proxyConfig ?? { useApifyProxy: true },
    },
  });
}

/**
 * agentx/reddit-searcher — hot topics and trend discovery
 */
export async function runAgentxRedditSearcher(
  input: AgentxRedditSearcherInput,
): Promise<ApifyRunResult<ApifyRedditPost>> {
  logger.info('Running agentx/reddit-searcher', {
    queries: input.queries,
    subreddits: input.subreddits,
  });

  return runApifyActor<ApifyRedditPost>({
    actorId: APIFY_ACTORS.REDDIT_SEARCHER,
    input: {
      ...input,
      proxyConfig: input.proxyConfig ?? { useApifyProxy: true },
    },
  });
}

/**
 * agentx/subreddit-subscribers — subscriber metadata + activity
 */
export async function runAgentxSubredditSubscribers(
  input: AgentxSubredditSubscribersInput,
): Promise<ApifyRunResult<Record<string, unknown>>> {
  logger.info('Running agentx/subreddit-subscribers', {
    subreddits: input.subreddits,
  });

  return runApifyActor<Record<string, unknown>>({
    actorId: APIFY_ACTORS.SUBREDDIT_SUBSCRIBERS,
    input: {
      ...input,
      proxyConfig: input.proxyConfig ?? { useApifyProxy: true },
    },
  });
}

// ---------------------------------------------------------------------------
// Generic Apify Reddit post + comment scrapers
// ---------------------------------------------------------------------------

/**
 * Scrape posts from one or more subreddits via Apify.
 */
export async function apifyScrapePosts(
  subreddits: string[],
  options: {
    maxPostsPerSubreddit?: number;
    sort?: 'hot' | 'new' | 'top';
    timeFilter?: string;
    includeComments?: boolean;
  } = {},
): Promise<ApifyRedditPost[]> {
  const result = await runTrudaxRedditScraper({
    subreddits,
    maxItems: options.maxPostsPerSubreddit ?? 50,
    sort: options.sort ?? 'hot',
    time: options.timeFilter as TrudaxRedditScraperInput['time'],
  });

  return result.items;
}

/**
 * Search Reddit via Apify for broader coverage.
 */
export async function apifySearch(
  queries: string[],
  options: {
    subreddits?: string[];
    sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
    timeFilter?: string;
    maxPostsPerQuery?: number;
  } = {},
): Promise<ApifyRedditPost[]> {
  const result = await runAgentxRedditSearcher({
    queries,
    subreddits: options.subreddits,
    sort: options.sort ?? 'relevance',
    timeFilter: options.timeFilter as AgentxRedditSearcherInput['timeFilter'],
    maxPostsPerQuery: options.maxPostsPerQuery ?? 50,
  });

  return result.items;
}

export type { ApifyRedditPost, ApifyRedditComment };
