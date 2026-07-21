import { scrapeSubreddit } from '../reddit/subreddit.scraper';
import { scrapePost, flattenComments, getTopComments } from '../reddit/post.scraper';
import { scrapeUser } from '../reddit/user.scraper';
import { scrapeSearch, bulkSearch } from '../reddit/search.scraper';
import { scrapeTrending, scrapeMultiSubredditHot } from '../reddit/trend.scraper';
import { logger } from '../utils/logger';
import { ScrapeResult } from '../types/common.types';
import {
  SubredditScraperOptions,
  PostScraperOptions,
  UserScraperOptions,
  SearchScraperOptions,
} from '../types/reddit.types';

// ---------------------------------------------------------------------------
// Reddit Service — high-level facade over the scrapers
// ---------------------------------------------------------------------------

export class RedditService {
  // ---------- Subreddit ----------

  /**
   * Scrape posts from a subreddit.
   *
   * @example
   * const result = await reddit.getSubredditPosts({ subreddit: 'programming', sort: 'hot', limit: 50 });
   */
  async getSubredditPosts(options: SubredditScraperOptions) {
    return scrapeSubreddit(options);
  }

  // ---------- Post ----------

  /**
   * Scrape a single post and all its comments.
   *
   * @example
   * const result = await reddit.getPost({ postId: 'abc123', commentSort: 'top' });
   */
  async getPost(options: PostScraperOptions) {
    return scrapePost(options);
  }

  /**
   * Get a flat list of all comments from a post (BFS order).
   */
  async getFlatComments(options: PostScraperOptions) {
    const result = await scrapePost(options);
    return {
      ...result,
      data: {
        ...result.data,
        comments: flattenComments(result.data.comments),
      },
    };
  }

  /**
   * Get the top N comments from a post by score.
   */
  async getTopComments(options: PostScraperOptions & { n?: number }) {
    const result = await scrapePost(options);
    return {
      ...result,
      data: {
        ...result.data,
        comments: getTopComments(result.data.comments, options.n ?? 10),
      },
    };
  }

  // ---------- User ----------

  /**
   * Scrape a user's profile, posts, and comments.
   *
   * @example
   * const result = await reddit.getUser({ username: 'spez', limit: 25 });
   */
  async getUser(options: UserScraperOptions) {
    return scrapeUser(options);
  }

  // ---------- Search ----------

  /**
   * Search Reddit for posts.
   *
   * @example
   * const result = await reddit.search({ query: 'typescript tips', sort: 'top', limit: 50 });
   */
  async search(options: SearchScraperOptions) {
    return scrapeSearch(options);
  }

  /**
   * Run multiple search queries and return deduplicated results.
   */
  async bulkSearch(queries: string[], options?: Omit<SearchScraperOptions, 'query'>) {
    return bulkSearch(queries, options);
  }

  // ---------- Trending ----------

  /**
   * Get trending subreddits and optionally their hot posts.
   */
  async getTrending(options?: { includeHotPosts?: boolean; postsPerSubreddit?: number }) {
    return scrapeTrending(options);
  }

  /**
   * Aggregate hot posts from multiple subreddits.
   */
  async getMultiSubredditFeed(subreddits: string[], postsPerSubreddit?: number) {
    return scrapeMultiSubredditHot(subreddits, postsPerSubreddit);
  }

  // ---------- Compound ----------

  /**
   * Fetch the top posts from a subreddit and their comments.
   * Useful for building a rich feed with comment data.
   */
  async getSubredditFeedWithComments(options: {
    subreddit: string;
    postLimit?: number;
    commentLimit?: number;
    sort?: SubredditScraperOptions['sort'];
  }) {
    const start = Date.now();
    logger.info(`Fetching subreddit feed with comments: r/${options.subreddit}`);

    const subredditResult = await scrapeSubreddit({
      subreddit: options.subreddit,
      sort: options.sort ?? 'hot',
      limit: options.postLimit ?? 10,
    });

    const postsWithComments = await Promise.allSettled(
      subredditResult.data.posts.map(async (post) => {
        const postResult = await scrapePost({
          postId: post.id,
          subreddit: options.subreddit,
          commentLimit: options.commentLimit ?? 20,
          commentSort: 'top',
        });
        return postResult.data;
      }),
    );

    const enrichedPosts = postsWithComments
      .filter((r) => r.status === 'fulfilled')
      .map((r) => (r as PromiseFulfilledResult<typeof postsWithComments[0] extends PromiseFulfilledResult<infer T> ? T : never>).value);

    return {
      subreddit: subredditResult.data.subreddit,
      posts: enrichedPosts,
      metadata: {
        scrapedAt: new Date().toISOString(),
        source: 'reddit-api' as const,
        endpoint: `https://www.reddit.com/r/${options.subreddit}`,
        itemCount: enrichedPosts.length,
        truncated: false,
        durationMs: Date.now() - start,
      },
    } satisfies Omit<ScrapeResult<unknown>, 'data'> & { subreddit: unknown; posts: unknown[] };
  }
}

// Default singleton instance
export const reddit = new RedditService();
