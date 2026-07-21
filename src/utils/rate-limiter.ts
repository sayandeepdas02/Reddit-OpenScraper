import Bottleneck from 'bottleneck';
import { config } from '../config/config';
import { logger } from './logger';

// ---------------------------------------------------------------------------
// Rate limiter instances
// ---------------------------------------------------------------------------

/** Rate limiter for unauthenticated Reddit API requests */
export const redditUnauthRateLimiter = new Bottleneck({
  reservoir: config.reddit.rateLimitPerMin,
  reservoirRefreshAmount: config.reddit.rateLimitPerMin,
  reservoirRefreshInterval: 60_000, // 1 minute
  maxConcurrent: 5,
  minTime: Math.ceil(60_000 / config.reddit.rateLimitPerMin),
});

/** Rate limiter for authenticated Reddit OAuth2 API requests */
export const redditAuthRateLimiter = new Bottleneck({
  reservoir: config.reddit.rateLimitAuthPerMin,
  reservoirRefreshAmount: config.reddit.rateLimitAuthPerMin,
  reservoirRefreshInterval: 60_000,
  maxConcurrent: 10,
  minTime: Math.ceil(60_000 / config.reddit.rateLimitAuthPerMin),
});

/** Rate limiter for Apify API calls */
export const apifyRateLimiter = new Bottleneck({
  reservoir: config.apify.rateLimitPerMin,
  reservoirRefreshAmount: config.apify.rateLimitPerMin,
  reservoirRefreshInterval: 60_000,
  maxConcurrent: 3,
  minTime: Math.ceil(60_000 / config.apify.rateLimitPerMin),
});

// ---------------------------------------------------------------------------
// Attach event listeners for observability
// ---------------------------------------------------------------------------
function attachListeners(limiter: Bottleneck, name: string): void {
  limiter.on('failed', async (error, jobInfo) => {
    if (jobInfo.retryCount < 2) {
      logger.warn(`[${name}] Rate limit job failed, retrying...`, {
        retryCount: jobInfo.retryCount,
        error: (error as Error).message,
      });
      return 1_000; // retry after 1s
    }
    return undefined; // don't retry
  });

  limiter.on('dropped', (dropped) => {
    logger.error(`[${name}] Job dropped due to overflow`, { dropped });
  });
}

attachListeners(redditUnauthRateLimiter, 'reddit-unauth');
attachListeners(redditAuthRateLimiter, 'reddit-auth');
attachListeners(apifyRateLimiter, 'apify');

// ---------------------------------------------------------------------------
// Convenience wrappers
// ---------------------------------------------------------------------------

/** Schedule a function through the unauthenticated Reddit rate limiter */
export function scheduleRedditUnauth<T>(fn: () => Promise<T>): Promise<T> {
  return redditUnauthRateLimiter.schedule(fn);
}

/** Schedule a function through the authenticated Reddit rate limiter */
export function scheduleRedditAuth<T>(fn: () => Promise<T>): Promise<T> {
  return redditAuthRateLimiter.schedule(fn);
}

/** Schedule a function through the Apify rate limiter */
export function scheduleApify<T>(fn: () => Promise<T>): Promise<T> {
  return apifyRateLimiter.schedule(fn);
}

// ---------------------------------------------------------------------------
// Respect Reddit's X-Ratelimit-* response headers dynamically
// ---------------------------------------------------------------------------
export interface RedditRateLimitHeaders {
  remaining: number;
  used: number;
  resetSeconds: number;
}

/**
 * Parses X-Ratelimit-* headers from a Reddit API response and adjusts
 * the limiter reservoir accordingly. Call this after every Reddit request.
 */
export async function applyRedditRateLimitHeaders(
  headers: Record<string, string | string[] | undefined>,
  authenticated = false,
): Promise<void> {
  const remaining = parseFloat((headers['x-ratelimit-remaining'] as string) ?? '');
  const resetSeconds = parseFloat((headers['x-ratelimit-reset'] as string) ?? '');

  if (isNaN(remaining) || isNaN(resetSeconds)) return;

  const limiter = authenticated ? redditAuthRateLimiter : redditUnauthRateLimiter;

  // Update reservoir to actual remaining count from server
  await limiter.updateSettings({ reservoir: Math.floor(remaining) });

  if (remaining < 5) {
    logger.warn('Reddit rate limit nearly exhausted', {
      remaining,
      resetSeconds,
      authenticated,
    });
  }
}
