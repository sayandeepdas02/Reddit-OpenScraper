import { fetchUser, fetchUserSubmissions } from '../api/reddit.api';
import { autoPaginate } from '../utils/pagination';
import { validate, userScraperInputSchema } from '../utils/validators';
import { logger } from '../utils/logger';
import { ScrapeResult, PaginatedResult } from '../types/common.types';
import {
  RedditUser,
  RedditPost,
  RedditComment,
  UserScraperOptions,
} from '../types/reddit.types';
import { TimeFilter } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// User Scraper
// ---------------------------------------------------------------------------

export interface UserScrapeResult {
  user: RedditUser;
  posts: RedditPost[];
  comments: RedditComment[];
}

/**
 * Scrape a Reddit user's profile, posts, and comments.
 */
export async function scrapeUser(
  options: UserScraperOptions,
): Promise<ScrapeResult<UserScrapeResult>> {
  const start = Date.now();

  const input = validate(userScraperInputSchema, options);

  logger.info(`Scraping user: u/${input.username}`, {
    includePosts: input.includePosts,
    includeComments: input.includeComments,
    limit: input.limit,
  });

  // Fetch user profile
  const user = await fetchUser(input.username);
  logger.info(`User: u/${user.name}`, {
    totalKarma: user.totalKarma,
    accountAge: Math.floor(
      (Date.now() / 1000 - user.createdUtc) / (86400 * 365),
    ) + ' years',
  });

  let posts: RedditPost[] = [];
  let comments: RedditComment[] = [];
  const limit = input.limit ?? 25;

  // Fetch posts
  if (input.includePosts) {
    if (limit > 100) {
      posts = (await autoPaginate<RedditPost | RedditComment>({
        maxItems: limit,
        label: `u/${input.username}/submitted`,
        fetchPage: async (after) => {
          const result = await fetchUserSubmissions(input.username, 'submitted', {
            limit: 100,
            after: after ?? undefined,
            sort: input.sort,
            t: input.timeFilter as TimeFilter,
          });
          return result as PaginatedResult<RedditPost | RedditComment>;
        },
      })).filter((item): item is RedditPost => 'title' in item);
    } else {
      const result = await fetchUserSubmissions(input.username, 'submitted', {
        limit: Math.min(limit, 100),
        after: input.after,
        sort: input.sort,
        t: input.timeFilter as TimeFilter,
      });
      posts = result.items.filter((item): item is RedditPost => 'title' in item);
    }
    logger.info(`Fetched ${posts.length} posts from u/${input.username}`);
  }

  // Fetch comments
  if (input.includeComments) {
    if (limit > 100) {
      comments = (await autoPaginate<RedditPost | RedditComment>({
        maxItems: limit,
        label: `u/${input.username}/comments`,
        fetchPage: async (after) => {
          const result = await fetchUserSubmissions(input.username, 'comments', {
            limit: 100,
            after: after ?? undefined,
            sort: input.sort,
            t: input.timeFilter as TimeFilter,
          });
          return result as PaginatedResult<RedditPost | RedditComment>;
        },
      })).filter((item): item is RedditComment => 'body' in item);
    } else {
      const result = await fetchUserSubmissions(input.username, 'comments', {
        limit: Math.min(limit, 100),
        sort: input.sort,
        t: input.timeFilter as TimeFilter,
      });
      comments = result.items.filter((item): item is RedditComment => 'body' in item);
    }
    logger.info(`Fetched ${comments.length} comments from u/${input.username}`);
  }

  const totalItems = 1 + posts.length + comments.length;

  return {
    data: { user, posts, comments },
    metadata: {
      scrapedAt: new Date().toISOString(),
      source: 'reddit-api',
      endpoint: `https://www.reddit.com/user/${input.username}/`,
      itemCount: totalItems,
      truncated: false,
      durationMs: Date.now() - start,
    },
  };
}
