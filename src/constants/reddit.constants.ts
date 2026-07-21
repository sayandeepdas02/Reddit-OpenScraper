// ---------------------------------------------------------------------------
// Reddit API Constants
// ---------------------------------------------------------------------------

export const REDDIT_BASE_URL = 'https://www.reddit.com';
export const REDDIT_OAUTH_BASE_URL = 'https://oauth.reddit.com';
export const REDDIT_AUTH_URL = 'https://www.reddit.com/api/v1/access_token';

/** Minimum milliseconds between requests to respect rate limits */
export const REDDIT_MIN_REQUEST_INTERVAL_MS = 1_000; // 1 s

/** Maximum items per API page (Reddit hard cap) */
export const REDDIT_MAX_PAGE_SIZE = 100;

/** Maximum depth for comment tree expansion */
export const REDDIT_MAX_COMMENT_DEPTH = 10;

// ---------------------------------------------------------------------------
// Sort types
// ---------------------------------------------------------------------------
export const SUBREDDIT_SORTS = ['hot', 'new', 'top', 'rising', 'controversial'] as const;
export type SubredditSort = (typeof SUBREDDIT_SORTS)[number];

export const SEARCH_SORTS = ['relevance', 'hot', 'top', 'new', 'comments'] as const;
export type SearchSort = (typeof SEARCH_SORTS)[number];

// ---------------------------------------------------------------------------
// Time filters (applies to "top" and "controversial" sorts)
// ---------------------------------------------------------------------------
export const TIME_FILTERS = ['hour', 'day', 'week', 'month', 'year', 'all'] as const;
export type TimeFilter = (typeof TIME_FILTERS)[number];

// ---------------------------------------------------------------------------
// Post types / flairs
// ---------------------------------------------------------------------------
export const POST_TYPES = ['link', 'self', 'image', 'video', 'gallery', 'poll'] as const;
export type PostType = (typeof POST_TYPES)[number];

// ---------------------------------------------------------------------------
// Search scopes
// ---------------------------------------------------------------------------
export const SEARCH_SCOPES = ['subreddit', 'all'] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

// ---------------------------------------------------------------------------
// Apify actor IDs for Reddit
// ---------------------------------------------------------------------------
export const APIFY_ACTORS = {
  /** trudax/reddit-scraper — unlimited posts, comments, communities, users */
  REDDIT_SCRAPER: 'trudax/reddit-scraper',
  /** agentx/subreddit-scraper — subreddit posts + insights */
  SUBREDDIT_SCRAPER: 'agentx/subreddit-scraper',
  /** agentx/reddit-searcher — hot topics + trends */
  REDDIT_SEARCHER: 'agentx/reddit-searcher',
  /** agentx/subreddit-subscribers — subscriber metadata */
  SUBREDDIT_SUBSCRIBERS: 'agentx/subreddit-subscribers',
} as const;

export type ApifyActorId = (typeof APIFY_ACTORS)[keyof typeof APIFY_ACTORS];

// ---------------------------------------------------------------------------
// HTTP headers
// ---------------------------------------------------------------------------
export const DEFAULT_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
} as const;

// ---------------------------------------------------------------------------
// Error messages
// ---------------------------------------------------------------------------
export const ERROR_MESSAGES = {
  RATE_LIMITED: 'Rate limited by Reddit API. Backing off.',
  SUBREDDIT_NOT_FOUND: 'Subreddit not found or banned.',
  POST_NOT_FOUND: 'Post not found or deleted.',
  USER_NOT_FOUND: 'User not found or suspended.',
  AUTH_REQUIRED: 'Authentication required for this resource.',
  APIFY_TOKEN_MISSING: 'APIFY_TOKEN is not set. Cannot use Apify actor wrapper.',
  NETWORK_ERROR: 'Network error. Check your internet connection.',
  TIMEOUT: 'Request timed out.',
} as const;
