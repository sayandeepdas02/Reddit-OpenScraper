import { apifyScrapePosts, apifySearch } from '../api/apify.api';
import {
  runTrudaxRedditScraper,
  runAgentxSubredditScraper,
  runAgentxRedditSearcher,
  runAgentxSubredditSubscribers,
} from '../api/apify.api';
import { isApifyConfigured } from '../config/config';
import { logger } from '../utils/logger';
import { ERROR_MESSAGES } from '../constants/reddit.constants';
import { ApifyRedditPost } from '../types/apify.types';
import { ScrapeMetadata } from '../types/common.types';

// ---------------------------------------------------------------------------
// Apify Service — high-level facade for Apify-based Reddit scraping
// ---------------------------------------------------------------------------

function requireApify(): void {
  if (!isApifyConfigured()) {
    throw new Error(ERROR_MESSAGES.APIFY_TOKEN_MISSING);
  }
}

export class ApifyService {
  /**
   * Scrape posts from one or more subreddits via Apify actors.
   * Uses `trudax/reddit-scraper` actor.
   *
   * @example
   * const posts = await apify.scrapePosts(['programming', 'typescript'], { maxPostsPerSubreddit: 100 });
   */
  async scrapePosts(
    subreddits: string[],
    options: {
      maxPostsPerSubreddit?: number;
      sort?: 'hot' | 'new' | 'top';
      timeFilter?: 'day' | 'week' | 'month' | 'year' | 'all';
    } = {},
  ): Promise<{ items: ApifyRedditPost[]; metadata: ScrapeMetadata }> {
    requireApify();
    const start = Date.now();

    logger.info('Apify: scraping subreddit posts', { subreddits, options });

    const items = await apifyScrapePosts(subreddits, options);

    return {
      items,
      metadata: {
        scrapedAt: new Date().toISOString(),
        source: 'apify',
        endpoint: 'trudax/reddit-scraper',
        itemCount: items.length,
        truncated: false,
        durationMs: Date.now() - start,
      },
    };
  }

  /**
   * Search Reddit via Apify for broader coverage and higher volume.
   * Uses `agentx/reddit-searcher` actor.
   *
   * @example
   * const results = await apify.search(['nodejs best practices', 'typescript tips']);
   */
  async search(
    queries: string[],
    options: {
      subreddits?: string[];
      sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
      timeFilter?: string;
      maxPostsPerQuery?: number;
    } = {},
  ): Promise<{ items: ApifyRedditPost[]; metadata: ScrapeMetadata }> {
    requireApify();
    const start = Date.now();

    logger.info('Apify: searching Reddit', { queries, options });

    const items = await apifySearch(queries, options);

    return {
      items,
      metadata: {
        scrapedAt: new Date().toISOString(),
        source: 'apify',
        endpoint: 'agentx/reddit-searcher',
        itemCount: items.length,
        truncated: false,
        durationMs: Date.now() - start,
      },
    };
  }

  /**
   * Get subreddit subscriber metadata via Apify.
   * Uses `agentx/subreddit-subscribers` actor.
   */
  async getSubscriberData(
    subreddits: string[],
  ): Promise<{ items: Record<string, unknown>[]; metadata: ScrapeMetadata }> {
    requireApify();
    const start = Date.now();

    logger.info('Apify: fetching subscriber data', { subreddits });

    const result = await runAgentxSubredditSubscribers({ subreddits });

    return {
      items: result.items,
      metadata: {
        scrapedAt: new Date().toISOString(),
        source: 'apify',
        endpoint: 'agentx/subreddit-subscribers',
        itemCount: result.items.length,
        truncated: false,
        durationMs: Date.now() - start,
      },
    };
  }

  /**
   * Run a raw Apify actor — advanced use case for direct control.
   */
  readonly raw = {
    trudaxRedditScraper: runTrudaxRedditScraper,
    agentxSubredditScraper: runAgentxSubredditScraper,
    agentxRedditSearcher: runAgentxRedditSearcher,
    agentxSubredditSubscribers: runAgentxSubredditSubscribers,
  };
}

// Default singleton instance
export const apify = new ApifyService();
