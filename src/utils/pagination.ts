import { PaginatedResult } from '../types/common.types';
import { logger } from './logger';

// ---------------------------------------------------------------------------
// Reddit Pagination (after/before cursor-based)
// ---------------------------------------------------------------------------

export interface PageParams {
  /** Cursor to fetch results AFTER this fullname */
  after?: string;
  /** Cursor to fetch results BEFORE this fullname */
  before?: string;
  /** Number of results to fetch (max 100) */
  count?: number;
  /** Page size (limit per request) */
  limit?: number;
}

/** Builds Reddit listing query params */
export function buildPageParams(params: PageParams): Record<string, string> {
  const query: Record<string, string> = {};
  if (params.after) query['after'] = params.after;
  if (params.before) query['before'] = params.before;
  if (params.count !== undefined) query['count'] = String(params.count);
  if (params.limit !== undefined) query['limit'] = String(params.limit);
  return query;
}

// ---------------------------------------------------------------------------
// Auto-paginator
// ---------------------------------------------------------------------------

export interface AutoPaginateOptions<T> {
  /** Function that fetches a single page */
  fetchPage: (after: string | null) => Promise<PaginatedResult<T>>;
  /** Stop fetching after this many total items */
  maxItems: number;
  /** Optional label for logging */
  label?: string;
}

/**
 * Automatically fetches pages until `maxItems` are collected or no more
 * pages are available.
 */
export async function autoPaginate<T>(
  options: AutoPaginateOptions<T>,
): Promise<T[]> {
  const { fetchPage, maxItems, label = 'paginator' } = options;

  const allItems: T[] = [];
  let after: string | null = null;
  let page = 1;

  while (allItems.length < maxItems) {
    logger.debug(`[${label}] Fetching page ${page}`, {
      after,
      collected: allItems.length,
      target: maxItems,
    });

    const result = await fetchPage(after);

    if (!result.items.length) {
      logger.debug(`[${label}] No items on page ${page} — stopping`);
      break;
    }

    const remaining = maxItems - allItems.length;
    const toTake = result.items.slice(0, remaining);
    allItems.push(...toTake);

    logger.debug(`[${label}] Collected ${allItems.length}/${maxItems} items`, {
      pageItems: result.items.length,
      taken: toTake.length,
    });

    if (!result.hasMore || !result.after) {
      logger.debug(`[${label}] No more pages — stopping`);
      break;
    }

    after = result.after;
    page++;
  }

  return allItems;
}

// ---------------------------------------------------------------------------
// Parse Reddit listing response into PaginatedResult
// ---------------------------------------------------------------------------

export interface RedditListingData<T> {
  data: {
    after: string | null;
    before: string | null;
    dist: number;
    children: Array<{ kind: string; data: T }>;
  };
}

export function parseListingResponse<T>(
  listing: RedditListingData<T>,
): PaginatedResult<T> {
  const { after, before, children, dist } = listing.data;
  const items = children.map((c) => c.data);

  return {
    items,
    after: after ?? null,
    before: before ?? null,
    total: dist,
    hasMore: Boolean(after),
  };
}
