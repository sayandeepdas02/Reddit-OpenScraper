import { redditUnauthClient, httpGet } from '../clients/http.client';
import { scheduleRedditUnauth } from '../utils/rate-limiter';
import { parseListingResponse } from '../utils/pagination';
import { logger } from '../utils/logger';
import { PaginatedResult } from '../types/common.types';
import {
  RedditPost,
  RedditComment,
  RedditUser,
  Subreddit,
  TrendingSubreddit,
} from '../types/reddit.types';
import { SubredditSort, TimeFilter } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Raw Reddit JSON API response shapes
// ---------------------------------------------------------------------------

interface RawRedditPost {
  id: string;
  name: string;
  title: string;
  selftext: string;
  selftext_html: string | null;
  author: string;
  author_fullname: string | null;
  subreddit: string;
  subreddit_id: string;
  subreddit_name_prefixed: string;
  url: string;
  permalink: string;
  score: number;
  upvote_ratio: number;
  ups: number;
  downs: number;
  num_comments: number;
  num_crossposts: number;
  created_utc: number;
  edited: boolean | number;
  is_self: boolean;
  over_18: boolean;
  spoiler: boolean;
  stickied: boolean;
  archived: boolean;
  locked: boolean;
  link_flair_text: string | null;
  link_flair_css_class: string | null;
  author_flair_text: string | null;
  thumbnail: string | null;
  thumbnail_width: number | null;
  thumbnail_height: number | null;
  preview: unknown;
  crosspost_parent: string | null;
  total_awards_received: number;
  all_awardings: unknown[];
  distinguished: string | null;
  suggested_sort: string | null;
  gallery_data: unknown | null;
  poll_data: unknown | null;
  post_hint?: string;
  is_video: boolean;
  is_gallery: boolean;
}

interface RawRedditComment {
  id: string;
  name: string;
  body: string;
  body_html: string | null;
  author: string;
  author_fullname: string | null;
  subreddit: string;
  link_id: string;
  parent_id: string;
  score: number;
  ups: number;
  downs: number;
  created_utc: number;
  edited: boolean | number;
  stickied: boolean;
  locked: boolean;
  archived: boolean;
  distinguished: string | null;
  depth: number;
  replies: { data: { children: Array<{ kind: string; data: RawRedditComment | { count: number; id: string } }> } } | string;
  total_awards_received: number;
  author_flair_text: string | null;
}

interface RawRedditUser {
  id: string;
  name: string;
  created_utc: number;
  link_karma: number;
  comment_karma: number;
  total_karma: number;
  is_gold: boolean;
  verified: boolean;
  icon_img: string | null;
  subreddit: {
    display_name: string;
    title: string;
    public_description: string;
    subscribers: number;
  } | null;
  is_suspended?: boolean;
}

interface RawSubreddit {
  id: string;
  display_name: string;
  display_name_prefixed: string;
  title: string;
  public_description: string;
  description: string;
  subscribers: number;
  active_user_count: number | null;
  created_utc: number;
  over18: boolean;
  subreddit_type: string;
  url: string;
  icon_img: string | null;
  banner_img: string | null;
  primary_color: string | null;
  key_color: string | null;
  submission_type: string;
}

// ---------------------------------------------------------------------------
// Normalizers
// ---------------------------------------------------------------------------

function normalizePost(raw: RawRedditPost): RedditPost {
  const postType = raw.is_video
    ? 'video'
    : raw.is_gallery
    ? 'gallery'
    : raw.is_self
    ? 'self'
    : raw.post_hint === 'image'
    ? 'image'
    : 'link';

  return {
    id: raw.id,
    fullname: raw.name,
    title: raw.title,
    selftext: raw.selftext || null,
    selftextHtml: raw.selftext_html || null,
    author: raw.author,
    authorFullname: raw.author_fullname,
    subreddit: raw.subreddit,
    subredditId: raw.subreddit_id,
    subredditPrefixed: raw.subreddit_name_prefixed,
    url: raw.url,
    permalink: `https://www.reddit.com${raw.permalink}`,
    score: raw.score,
    upvoteRatio: raw.upvote_ratio,
    ups: raw.ups,
    downs: raw.downs,
    numComments: raw.num_comments,
    numCrossposts: raw.num_crossposts,
    createdUtc: raw.created_utc,
    createdAt: new Date(raw.created_utc * 1000).toISOString(),
    edited: raw.edited,
    postType,
    isSelf: raw.is_self,
    over18: raw.over_18,
    spoiler: raw.spoiler,
    stickied: raw.stickied,
    archived: raw.archived,
    locked: raw.locked,
    linkFlairText: raw.link_flair_text,
    linkFlairCssClass: raw.link_flair_css_class,
    authorFlairText: raw.author_flair_text,
    thumbnail: raw.thumbnail && !['self', 'default', 'nsfw', 'spoiler'].includes(raw.thumbnail) ? raw.thumbnail : null,
    thumbnailWidth: raw.thumbnail_width,
    thumbnailHeight: raw.thumbnail_height,
    preview: raw.preview as RedditPost['preview'],
    crosspostParentId: raw.crosspost_parent ?? null,
    totalAwardsReceived: raw.total_awards_received,
    allAwardings: (raw.all_awardings as RedditPost['allAwardings']) ?? [],
    distinguished: raw.distinguished,
    suggestedSort: raw.suggested_sort,
    galleryData: raw.gallery_data as RedditPost['galleryData'],
    pollData: raw.poll_data as RedditPost['pollData'],
  };
}

function normalizeComment(raw: RawRedditComment, depth = 0): RedditComment {
  const replies: RedditComment[] = [];
  let moreRepliesCount = 0;

  if (raw.replies && typeof raw.replies !== 'string') {
    for (const child of raw.replies.data.children) {
      if (child.kind === 't1') {
        replies.push(normalizeComment(child.data as RawRedditComment, depth + 1));
      } else if (child.kind === 'more') {
        const moreData = child.data as { count: number };
        moreRepliesCount += moreData.count ?? 0;
      }
    }
  }

  return {
    id: raw.id,
    fullname: raw.name,
    body: raw.body,
    bodyHtml: raw.body_html,
    author: raw.author,
    authorFullname: raw.author_fullname,
    subreddit: raw.subreddit,
    linkId: raw.link_id,
    parentId: raw.parent_id,
    score: raw.score,
    ups: raw.ups,
    downs: raw.downs,
    createdUtc: raw.created_utc,
    createdAt: new Date(raw.created_utc * 1000).toISOString(),
    edited: raw.edited,
    stickied: raw.stickied,
    locked: raw.locked,
    archived: raw.archived,
    distinguished: raw.distinguished,
    isTopLevel: raw.parent_id.startsWith('t3_'),
    depth,
    replies,
    moreRepliesCount,
    totalAwardsReceived: raw.total_awards_received,
    authorFlairText: raw.author_flair_text,
  };
}

function normalizeUser(raw: RawRedditUser): RedditUser {
  return {
    id: raw.id,
    name: raw.name,
    createdUtc: raw.created_utc,
    createdAt: new Date(raw.created_utc * 1000).toISOString(),
    linkKarma: raw.link_karma,
    commentKarma: raw.comment_karma,
    totalKarma: raw.total_karma,
    isPremium: raw.is_gold,
    verified: raw.verified,
    iconImg: raw.icon_img,
    subreddit: raw.subreddit
      ? {
          displayName: raw.subreddit.display_name,
          title: raw.subreddit.title,
          publicDescription: raw.subreddit.public_description,
          subscribers: raw.subreddit.subscribers,
        }
      : null,
    isSuspended: raw.is_suspended ?? false,
  };
}

function normalizeSubreddit(raw: RawSubreddit): Subreddit {
  return {
    id: raw.id,
    name: raw.display_name,
    displayNamePrefixed: raw.display_name_prefixed,
    title: raw.title,
    publicDescription: raw.public_description,
    description: raw.description,
    subscribers: raw.subscribers,
    activeAccounts: raw.active_user_count,
    createdUtc: raw.created_utc,
    createdAt: new Date(raw.created_utc * 1000).toISOString(),
    over18: raw.over18,
    subredditType: raw.subreddit_type,
    url: `https://www.reddit.com${raw.url}`,
    iconImg: raw.icon_img,
    bannerImg: raw.banner_img,
    primaryColor: raw.primary_color,
    keyColor: raw.key_color,
    submissionType: raw.submission_type,
  };
}

// ---------------------------------------------------------------------------
// API Functions
// ---------------------------------------------------------------------------

/**
 * Fetch posts from a subreddit listing.
 */
export async function fetchSubredditPosts(
  subreddit: string,
  sort: SubredditSort = 'hot',
  params: {
    limit?: number;
    after?: string;
    before?: string;
    t?: TimeFilter;
  } = {},
): Promise<PaginatedResult<RedditPost>> {
  logger.debug(`Fetching r/${subreddit} posts`, { sort, params });

  const url = `/r/${subreddit}/${sort}.json`;
  const query: Record<string, string | number> = {
    limit: params.limit ?? 25,
    raw_json: 1,
  };
  if (params.after) query['after'] = params.after;
  if (params.before) query['before'] = params.before;
  if (params.t) query['t'] = params.t;

  const data = await scheduleRedditUnauth(() =>
    httpGet<{ data: { after: string | null; before: string | null; dist: number; children: Array<{ kind: string; data: RawRedditPost }> } }>(
      redditUnauthClient,
      url,
      query,
    ),
  );

  const result = parseListingResponse<RawRedditPost>(data as Parameters<typeof parseListingResponse<RawRedditPost>>[0]);
  return {
    ...result,
    items: result.items.map(normalizePost),
  };
}

/**
 * Fetch a subreddit's about/metadata.
 */
export async function fetchSubredditInfo(subreddit: string): Promise<Subreddit> {
  logger.debug(`Fetching subreddit info: r/${subreddit}`);

  const data = await scheduleRedditUnauth(() =>
    httpGet<{ data: RawSubreddit }>(
      redditUnauthClient,
      `/r/${subreddit}/about.json`,
      { raw_json: 1 },
    ),
  );

  return normalizeSubreddit(data.data);
}

/**
 * Fetch a single post and its comments.
 */
export async function fetchPost(
  subreddit: string,
  postId: string,
  commentSort = 'top',
  commentLimit = 50,
): Promise<{ post: RedditPost; comments: RedditComment[] }> {
  logger.debug(`Fetching post ${postId} from r/${subreddit}`);

  const url = `/r/${subreddit}/comments/${postId}.json`;
  const data = await scheduleRedditUnauth(() =>
    httpGet<[
      { data: { children: Array<{ kind: string; data: RawRedditPost }> } },
      { data: { children: Array<{ kind: string; data: RawRedditComment }> } },
    ]>(redditUnauthClient, url, {
      sort: commentSort,
      limit: commentLimit,
      raw_json: 1,
      depth: 10,
    }),
  );

  const [postListing, commentListing] = data;
  const rawPost = postListing.data.children[0]?.data;
  if (!rawPost) throw new Error(`Post ${postId} not found`);

  const comments: RedditComment[] = commentListing.data.children
    .filter((c) => c.kind === 't1')
    .map((c) => normalizeComment(c.data));

  return { post: normalizePost(rawPost), comments };
}

/**
 * Fetch a user's profile.
 */
export async function fetchUser(username: string): Promise<RedditUser> {
  logger.debug(`Fetching user profile: u/${username}`);

  const data = await scheduleRedditUnauth(() =>
    httpGet<{ data: RawRedditUser }>(
      redditUnauthClient,
      `/user/${username}/about.json`,
      { raw_json: 1 },
    ),
  );

  return normalizeUser(data.data);
}

/**
 * Fetch a user's submissions (posts or comments).
 */
export async function fetchUserSubmissions(
  username: string,
  type: 'submitted' | 'comments' = 'submitted',
  params: { limit?: number; after?: string; sort?: string; t?: string } = {},
): Promise<PaginatedResult<RedditPost | RedditComment>> {
  logger.debug(`Fetching user ${type}: u/${username}`);

  const url = `/user/${username}/${type}.json`;
  const query: Record<string, string | number> = {
    limit: params.limit ?? 25,
    raw_json: 1,
  };
  if (params.after) query['after'] = params.after;
  if (params.sort) query['sort'] = params.sort;
  if (params.t) query['t'] = params.t;

  const data = await scheduleRedditUnauth(() =>
    httpGet<{ data: { after: string | null; before: string | null; dist: number; children: Array<{ kind: string; data: RawRedditPost | RawRedditComment }> } }>(
      redditUnauthClient,
      url,
      query,
    ),
  );

  const items = data.data.children.map((child) => {
    if (child.kind === 't3') return normalizePost(child.data as RawRedditPost);
    return normalizeComment(child.data as RawRedditComment);
  });

  return {
    items,
    after: data.data.after,
    before: data.data.before,
    total: data.data.dist,
    hasMore: Boolean(data.data.after),
  };
}

/**
 * Search Reddit posts.
 */
export async function searchReddit(
  query: string,
  params: {
    subreddit?: string;
    sort?: string;
    t?: string;
    limit?: number;
    after?: string;
    type?: string;
  } = {},
): Promise<PaginatedResult<RedditPost>> {
  const baseUrl = params.subreddit
    ? `/r/${params.subreddit}/search.json`
    : '/search.json';

  logger.debug(`Searching Reddit: "${query}"`, { params });

  const query_params: Record<string, string | number> = {
    q: query,
    limit: params.limit ?? 25,
    raw_json: 1,
    restrict_sr: params.subreddit ? 1 : 0,
  };
  if (params.sort) query_params['sort'] = params.sort;
  if (params.t) query_params['t'] = params.t;
  if (params.after) query_params['after'] = params.after;
  if (params.type) query_params['type'] = params.type;

  const data = await scheduleRedditUnauth(() =>
    httpGet<{ data: { after: string | null; before: string | null; dist: number; children: Array<{ kind: string; data: RawRedditPost }> } }>(
      redditUnauthClient,
      baseUrl,
      query_params,
    ),
  );

  const result = parseListingResponse<RawRedditPost>(data as Parameters<typeof parseListingResponse<RawRedditPost>>[0]);
  return {
    ...result,
    items: result.items.map(normalizePost),
  };
}

/**
 * Fetch trending subreddits from Reddit's sidebar JSON.
 */
export async function fetchTrendingSubreddits(): Promise<TrendingSubreddit[]> {
  logger.debug('Fetching trending subreddits');

  interface TrendingData {
    subreddit_names: string[];
  }

  const data = await scheduleRedditUnauth(() =>
    httpGet<TrendingData>(redditUnauthClient, '/api/trending_subreddits.json'),
  );

  // Fetch subscriber counts for each trending subreddit
  const results: TrendingSubreddit[] = await Promise.all(
    data.subreddit_names.map(async (name) => {
      try {
        const info = await fetchSubredditInfo(name);
        return {
          subredditName: name,
          subredditPrefixed: `r/${name}`,
          commentCount: 0,
          commentUrl: `https://www.reddit.com/r/${name}`,
          subscribers: info.subscribers,
          description: info.publicDescription,
        };
      } catch {
        return {
          subredditName: name,
          subredditPrefixed: `r/${name}`,
          commentCount: 0,
          commentUrl: `https://www.reddit.com/r/${name}`,
          subscribers: 0,
          description: '',
        };
      }
    }),
  );

  return results;
}
