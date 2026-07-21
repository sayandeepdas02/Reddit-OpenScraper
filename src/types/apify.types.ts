import { ApifyActorId } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Apify Actor Input/Output Types
// ---------------------------------------------------------------------------

/** Generic Apify actor run options */
export interface ApifyRunOptions {
  /** Actor ID to run */
  actorId: ApifyActorId;
  /** Actor input object */
  input: Record<string, unknown>;
  /** Memory allocation in MB (default: 1024) */
  memoryMbytes?: number;
  /** Run timeout in seconds */
  timeoutSecs?: number;
  /** Build tag to use (default: 'latest') */
  build?: string;
}

/** Apify actor run status */
export type ApifyRunStatus =
  | 'READY'
  | 'RUNNING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'TIMING-OUT'
  | 'TIMED-OUT'
  | 'ABORTING'
  | 'ABORTED';

/** Apify actor run result */
export interface ApifyRunResult<T = unknown> {
  runId: string;
  actorId: string;
  status: ApifyRunStatus;
  startedAt: string;
  finishedAt: string | null;
  /** Items from the default dataset */
  items: T[];
  /** Number of items in the dataset */
  itemCount: number;
  /** Usage statistics */
  usage: {
    computeUnits: number;
    datasetReads: number;
    datasetWrites: number;
    kvStoreReads: number;
    kvStoreWrites: number;
    requestQueueReads: number;
    requestQueueWrites: number;
  };
}

// ---------------------------------------------------------------------------
// trudax/reddit-scraper Input
// ---------------------------------------------------------------------------
export interface TrudaxRedditScraperInput {
  /** Start URLs or search terms */
  startUrls?: Array<{ url: string }>;
  /** Search term to use */
  searches?: string[];
  /** Subreddit names (without r/) */
  subreddits?: string[];
  /** Usernames to scrape */
  usernames?: string[];
  /** Sort type */
  sort?: 'hot' | 'new' | 'top' | 'rising';
  /** Time filter for 'top' sort */
  time?: 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';
  /** Max posts per subreddit */
  maxItems?: number;
  /** Proxy configuration */
  proxyConfig?: { useApifyProxy: boolean; apifyProxyGroups?: string[] };
}

// ---------------------------------------------------------------------------
// agentx/subreddit-scraper Input
// ---------------------------------------------------------------------------
export interface AgentxSubredditScraperInput {
  subreddits: string[];
  maxPostsPerSubreddit?: number;
  sort?: 'hot' | 'new' | 'top';
  timeFilter?: 'day' | 'week' | 'month' | 'year' | 'all';
  includeComments?: boolean;
  proxyConfig?: { useApifyProxy: boolean };
}

// ---------------------------------------------------------------------------
// agentx/reddit-searcher Input
// ---------------------------------------------------------------------------
export interface AgentxRedditSearcherInput {
  queries: string[];
  subreddits?: string[];
  sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
  timeFilter?: 'hour' | 'day' | 'week' | 'month' | 'year' | 'all';
  maxPostsPerQuery?: number;
  proxyConfig?: { useApifyProxy: boolean };
}

// ---------------------------------------------------------------------------
// agentx/subreddit-subscribers Input
// ---------------------------------------------------------------------------
export interface AgentxSubredditSubscribersInput {
  subreddits: string[];
  includeModeratorList?: boolean;
  proxyConfig?: { useApifyProxy: boolean };
}

// ---------------------------------------------------------------------------
// Generic Apify Reddit Post (output format varies by actor)
// ---------------------------------------------------------------------------
export interface ApifyRedditPost {
  id: string;
  title: string;
  url: string;
  permalink: string;
  subreddit: string;
  author: string;
  score: number;
  upvoteRatio?: number;
  numComments: number;
  createdAt: string;
  selftext?: string;
  thumbnail?: string;
  flair?: string;
  isVideo?: boolean;
  over18?: boolean;
  stickied?: boolean;
  totalAwards?: number;
}

export interface ApifyRedditComment {
  id: string;
  body: string;
  author: string;
  score: number;
  createdAt: string;
  depth: number;
  parentId: string;
  postId: string;
  subreddit: string;
}
