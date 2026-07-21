import { SubredditSort, TimeFilter, PostType } from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Reddit Data Model Types
// ---------------------------------------------------------------------------

// ---- Author / User --------------------------------------------------------

export interface RedditUser {
  id: string;
  name: string;
  /** Account creation time (Unix timestamp) */
  createdUtc: number;
  createdAt: string; // ISO 8601
  /** Karma from link (post) votes */
  linkKarma: number;
  /** Karma from comment votes */
  commentKarma: number;
  totalKarma: number;
  /** Whether this is a premium/gold account */
  isPremium: boolean;
  /** Whether account is verified */
  verified: boolean;
  /** Profile icon image URL */
  iconImg: string | null;
  /** User's self-description */
  subreddit: {
    displayName: string;
    title: string;
    publicDescription: string;
    subscribers: number;
  } | null;
  /** Whether the account is suspended */
  isSuspended: boolean;
}

// ---- Subreddit ------------------------------------------------------------

export interface Subreddit {
  id: string;
  name: string;
  /** Display name with r/ prefix */
  displayNamePrefixed: string;
  title: string;
  publicDescription: string;
  description: string;
  subscribers: number;
  activeAccounts: number | null;
  /** Community creation timestamp (Unix) */
  createdUtc: number;
  createdAt: string; // ISO 8601
  /** Whether this subreddit is NSFW */
  over18: boolean;
  /** Type: public | private | restricted | archived | gold_only | employees_only */
  subredditType: string;
  /** URL path, e.g. /r/programming/ */
  url: string;
  /** Icon image URL */
  iconImg: string | null;
  /** Banner image URL */
  bannerImg: string | null;
  /** Primary color (hex) */
  primaryColor: string | null;
  /** Key color (hex) */
  keyColor: string | null;
  /** Whether posts require flair */
  submissionType: string;
  sort?: SubredditSort;
}

// ---- Post (Link) ----------------------------------------------------------

export interface RedditPost {
  id: string;
  /** Full name: t3_<id> */
  fullname: string;
  title: string;
  /** Self text (for text posts, may contain markdown) */
  selftext: string | null;
  /** Self text as HTML */
  selftextHtml: string | null;
  /** Author username */
  author: string;
  /** Author full name */
  authorFullname: string | null;
  subreddit: string;
  subredditId: string;
  subredditPrefixed: string;
  /** Post URL (external link or Reddit permalink for self posts) */
  url: string;
  /** Reddit permalink, e.g. /r/programming/comments/abc123/title/ */
  permalink: string;
  score: number;
  upvoteRatio: number;
  ups: number;
  downs: number;
  numComments: number;
  numCrossposts: number;
  /** Post creation timestamp (Unix) */
  createdUtc: number;
  createdAt: string; // ISO 8601
  /** Whether the post was edited */
  edited: boolean | number;
  /** Post type */
  postType: PostType;
  /** Whether this is a self/text post */
  isSelf: boolean;
  /** NSFW flag */
  over18: boolean;
  /** Spoiler tag */
  spoiler: boolean;
  /** Whether the post is pinned */
  stickied: boolean;
  /** Whether the post is archived (locked for comments) */
  archived: boolean;
  /** Whether the post is locked */
  locked: boolean;
  /** Flair text */
  linkFlairText: string | null;
  /** Flair CSS class */
  linkFlairCssClass: string | null;
  /** Author flair text */
  authorFlairText: string | null;
  /** Thumbnail URL or keyword: 'self' | 'default' | 'nsfw' | 'image' | URL */
  thumbnail: string | null;
  thumbnailWidth: number | null;
  thumbnailHeight: number | null;
  /** Preview images */
  preview: PostPreview | null;
  /** Crosspost parent ID (if this is a crosspost) */
  crosspostParentId: string | null;
  /** Award count */
  totalAwardsReceived: number;
  /** Distinct awards */
  allAwardings: PostAward[];
  /** Whether post is distinguished (moderator/admin) */
  distinguished: string | null;
  /** Suggested sort for comments */
  suggestedSort: string | null;
  /** Media metadata for galleries */
  galleryData: GalleryData | null;
  /** Poll data if this is a poll */
  pollData: PollData | null;
}

export interface PostPreview {
  images: PreviewImage[];
  enabled: boolean;
}

export interface PreviewImage {
  source: ImageSource;
  resolutions: ImageSource[];
  id: string;
}

export interface ImageSource {
  url: string;
  width: number;
  height: number;
}

export interface PostAward {
  id: string;
  name: string;
  description: string;
  iconUrl: string;
  count: number;
  coinPrice: number;
}

export interface GalleryData {
  items: GalleryItem[];
}

export interface GalleryItem {
  mediaId: string;
  id: number;
}

export interface PollData {
  options: PollOption[];
  votingEndTimestamp: number;
  totalVoteCount: number;
}

export interface PollOption {
  id: string;
  text: string;
  voteCount?: number;
}

// ---- Comment --------------------------------------------------------------

export interface RedditComment {
  id: string;
  /** Full name: t1_<id> */
  fullname: string;
  /** Body text (markdown) */
  body: string;
  /** Body as HTML */
  bodyHtml: string | null;
  author: string;
  authorFullname: string | null;
  subreddit: string;
  /** The post this comment belongs to (t3_ prefixed) */
  linkId: string;
  /** Parent fullname (t3_ for top-level, t1_ for reply) */
  parentId: string;
  score: number;
  ups: number;
  downs: number;
  /** Comment creation timestamp (Unix) */
  createdUtc: number;
  createdAt: string; // ISO 8601
  edited: boolean | number;
  stickied: boolean;
  locked: boolean;
  archived: boolean;
  distinguished: string | null;
  /** Whether this is a top-level comment */
  isTopLevel: boolean;
  /** Depth in the comment tree (0 = top-level) */
  depth: number;
  /** Replies (nested comments) */
  replies: RedditComment[];
  /** Whether more replies were truncated */
  moreRepliesCount: number;
  totalAwardsReceived: number;
  authorFlairText: string | null;
}

// ---- Search Results -------------------------------------------------------

export interface RedditSearchResult {
  query: string;
  subreddit: string | null;
  sort: string;
  timeFilter: TimeFilter | null;
  posts: RedditPost[];
}

// ---- Trending -------------------------------------------------------------

export interface TrendingSubreddit {
  subredditName: string;
  subredditPrefixed: string;
  commentCount: number;
  commentUrl: string;
  subscribers: number;
  description: string;
}

// ---- Scraper Input Options ------------------------------------------------

export interface SubredditScraperOptions {
  subreddit: string;
  sort?: SubredditSort;
  timeFilter?: TimeFilter;
  limit?: number;
  after?: string;
  before?: string;
  autoPaginate?: boolean;
  includeComments?: boolean;
}

export interface PostScraperOptions {
  postId: string;
  subreddit?: string;
  commentLimit?: number;
  commentDepth?: number;
  commentSort?: 'confidence' | 'top' | 'new' | 'controversial' | 'old' | 'qa';
}

export interface UserScraperOptions {
  username: string;
  includeComments?: boolean;
  includePosts?: boolean;
  limit?: number;
  after?: string;
  sort?: 'hot' | 'new' | 'top' | 'controversial';
  timeFilter?: TimeFilter;
}

export interface SearchScraperOptions {
  query: string;
  subreddit?: string;
  sort?: 'relevance' | 'hot' | 'top' | 'new' | 'comments';
  timeFilter?: TimeFilter;
  limit?: number;
  after?: string;
  type?: 'link' | 'comment' | 'sr';
}
