// ---------------------------------------------------------------------------
// Common/Shared Types
// ---------------------------------------------------------------------------

/** Generic paginated result wrapper */
export interface PaginatedResult<T> {
  items: T[];
  /** Reddit cursor for fetching the next page */
  after: string | null;
  /** Reddit cursor for fetching the previous page */
  before: string | null;
  /** Approximate total count (not always available from Reddit) */
  total?: number;
  /** Whether there are more pages available */
  hasMore: boolean;
}

/** Standard scraper options shared by all scrapers */
export interface ScraperOptions {
  /** Maximum number of items to fetch total (across all pages) */
  limit?: number;
  /** Fetch items after this Reddit cursor (for pagination) */
  after?: string;
  /** Fetch items before this Reddit cursor (for pagination) */
  before?: string;
  /** Whether to follow pagination automatically until limit is reached */
  autoPaginate?: boolean;
}

/** Result of a single scrape operation */
export interface ScrapeResult<T> {
  data: T;
  metadata: ScrapeMetadata;
}

/** Metadata attached to every scrape result */
export interface ScrapeMetadata {
  /** Timestamp (ISO 8601) when the scrape was performed */
  scrapedAt: string;
  /** Source of the data: 'reddit-api' or 'apify' */
  source: 'reddit-api' | 'apify';
  /** The URL or Apify actor ID that was called */
  endpoint: string;
  /** Total number of items returned */
  itemCount: number;
  /** Whether the result was truncated due to limit */
  truncated: boolean;
  /** Time taken in milliseconds */
  durationMs: number;
}

/** HTTP error response shape */
export interface ApiError {
  statusCode: number;
  message: string;
  retryable: boolean;
}

/** Generic key-value record */
export type Record<K extends string | number | symbol, V> = {
  [P in K]: V;
};
