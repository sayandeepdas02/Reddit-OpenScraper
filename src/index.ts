/**
 * reddit-openscraper — Standalone Reddit OpenScraper
 *
 * Two strategies:
 *  1. Direct Reddit JSON API  → RedditService  (no API key needed for public data)
 *  2. Apify actor wrapper     → ApifyService   (requires APIFY_TOKEN)
 *
 * Usage:
 *   npm run dev           — run this demo
 *   npm run build         — compile TypeScript
 *   npm run start         — run compiled output
 */

import { reddit } from './services/reddit.service';
import { apify } from './services/apify.service';
import { isApifyConfigured } from './config/config';
import { logger } from './utils/logger';

// ---------------------------------------------------------------------------
// Re-export all public APIs for library usage
// ---------------------------------------------------------------------------
export { reddit, RedditService } from './services/reddit.service';
export { apify, ApifyService } from './services/apify.service';

// Scrapers
export { scrapeSubreddit, getSubredditInfo } from './reddit/subreddit.scraper';
export { scrapePost, flattenComments, getTopComments } from './reddit/post.scraper';
export { scrapeUser } from './reddit/user.scraper';
export { scrapeSearch, bulkSearch } from './reddit/search.scraper';
export { scrapeTrending, scrapeMultiSubredditHot } from './reddit/trend.scraper';

// API layer
export * from './api/reddit.api';
export * from './api/apify.api';

// Types
export * from './types/reddit.types';
export * from './types/apify.types';
export * from './types/common.types';

// Utils
export { logger } from './utils/logger';
export { withRetry } from './utils/retry';
export { autoPaginate } from './utils/pagination';
export { validate } from './utils/validators';

// ---------------------------------------------------------------------------
// Demo runner (executed when this file is the entrypoint)
// ---------------------------------------------------------------------------
async function runDemo(): Promise<void> {
  logger.info('═'.repeat(60));
  logger.info('  Reddit OpenScraper — Demo Run');
  logger.info('═'.repeat(60));

  // ── Demo 1: Subreddit Posts ──────────────────────────────────────────────
  logger.info('\n[1/4] Scraping r/programming (hot, limit 5)...');
  try {
    const subredditResult = await reddit.getSubredditPosts({
      subreddit: 'programming',
      sort: 'hot',
      limit: 5,
    });

    const { subreddit, posts } = subredditResult.data;
    logger.info(`✓ Subreddit: ${subreddit.title}`);
    logger.info(`  Subscribers: ${subreddit.subscribers.toLocaleString()}`);
    logger.info(`  Fetched ${posts.length} posts:`);
    for (const post of posts) {
      logger.info(`  • [${post.score}↑] ${post.title.slice(0, 70)}...`);
    }
  } catch (error) {
    logger.error('Subreddit scrape failed', { error: (error as Error).message });
  }

  // ── Demo 2: Search ───────────────────────────────────────────────────────
  logger.info('\n[2/4] Searching Reddit for "typescript best practices"...');
  try {
    const searchResult = await reddit.search({
      query: 'typescript best practices',
      sort: 'top',
      timeFilter: 'month',
      limit: 3,
    });

    logger.info(`✓ Search returned ${searchResult.data.posts.length} posts:`);
    for (const post of searchResult.data.posts) {
      logger.info(`  • [${post.score}↑] r/${post.subreddit} — ${post.title.slice(0, 60)}...`);
    }
  } catch (error) {
    logger.error('Search failed', { error: (error as Error).message });
  }

  // ── Demo 3: Trending ─────────────────────────────────────────────────────
  logger.info('\n[3/4] Fetching trending subreddits...');
  try {
    const trendingResult = await reddit.getTrending({ includeHotPosts: false });
    logger.info(`✓ Trending subreddits:`);
    for (const sub of trendingResult.data.trendingSubreddits) {
      logger.info(`  • r/${sub.subredditName} (${sub.subscribers.toLocaleString()} subscribers)`);
    }
  } catch (error) {
    logger.error('Trending fetch failed', { error: (error as Error).message });
  }

  // ── Demo 4: Apify wrapper (optional) ─────────────────────────────────────
  logger.info('\n[4/4] Apify actor wrapper...');
  if (isApifyConfigured()) {
    try {
      const apifyResult = await apify.scrapePosts(['typescript'], {
        maxPostsPerSubreddit: 5,
        sort: 'hot',
      });
      logger.info(`✓ Apify returned ${apifyResult.items.length} posts`);
    } catch (error) {
      logger.error('Apify scrape failed', { error: (error as Error).message });
    }
  } else {
    logger.warn('⚠ APIFY_TOKEN not set — skipping Apify demo');
    logger.warn('  Set APIFY_TOKEN in .env to enable the Apify actor wrapper');
  }

  logger.info('\n' + '═'.repeat(60));
  logger.info('  Demo complete!');
  logger.info('═'.repeat(60));
}

// Run demo only when this module is the entrypoint
if (require.main === module) {
  runDemo().catch((error) => {
    logger.error('Fatal error', { error: (error as Error).message });
    process.exit(1);
  });
}
