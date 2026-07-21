# 🚀 Reddit OpenScraper

![Open Source](https://img.shields.io/badge/Open%20Source-%F0%9F%92%9A-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/License-MIT-blue.svg)

A fully standalone, production-ready Reddit OpenScraper written in TypeScript. 

Built by **Sayandeep Das** to provide a seamless, highly customizable, and robust way to extract data from Reddit without the friction of unreliable third-party APIs.

---

## 👨‍💻 Author

**Sayandeep Das**
- 𝕏 (Twitter): [@sayan_not_deep](https://x.com/sayan_not_deep)
- 💼 LinkedIn: [Sayandeep Das](https://www.linkedin.com/in/sayandeep02/)

---

## 🌟 Benefits

- **100% Free & Open Source**: No hidden fees, no subscriptions. Host it yourself and scrape what you need.
- **Dual Scraping Strategies**: Choose between the **Direct Reddit API** (no API keys needed for public data) or the **Apify Actor Wrapper** for massive scale operations.
- **Robust & Reliable**: Built with exponential backoff retry logic and dynamic rate-limiting to ensure your scraper respects Reddit's limits (`X-Ratelimit-*` headers) and doesn't get blocked.
- **Auto-Pagination**: Effortlessly bypass Reddit's 100-item page limit. Just set your target number, and the scraper handles the cursors.
- **Type-Safe**: Fully written in TypeScript with `Zod` validation, ensuring the data you get is exactly what you expect.

---

## ⚡ Features

- 🔍 **Subreddit Scraper** — Extract posts by sort (hot, new, top, rising, controversial).
- 📄 **Post Scraper** — Grab the full post content along with the entire nested comment tree.
- 👤 **User Scraper** — Fetch user profiles, complete post history, and comment history.
- 🔎 **Search Scraper** — Perform site-wide or subreddit-specific searches.
- 📈 **Trending Scraper** — Discover trending subreddits and hot posts in real-time.
- 📦 **Bulk Operations** — Run multi-query searches and aggregate multi-subreddit feeds.
- 🔐 **OAuth2 Support** — Optional Reddit OAuth2 integration for significantly higher rate limits.

---

## 📂 Project Structure

```
src/
├── api/
│   ├── reddit.api.ts          # Low-level Reddit JSON API client
│   └── apify.api.ts           # Apify actor invocation client
├── reddit/
│   ├── subreddit.scraper.ts   # Subreddit posts scraper
│   ├── post.scraper.ts        # Post + comments scraper
│   ├── user.scraper.ts        # User profile scraper
│   ├── search.scraper.ts      # Reddit search scraper
│   └── trend.scraper.ts       # Trending/hot topics scraper
├── services/
│   ├── reddit.service.ts      # High-level Reddit service facade
│   └── apify.service.ts       # Apify actor service facade
├── clients/
│   ├── http.client.ts         # Shared Axios HTTP client
│   └── apify.client.ts        # Apify SDK client wrapper
├── utils/
│   ├── logger.ts              # Winston logger
│   ├── retry.ts               # Exponential backoff retry
│   ├── rate-limiter.ts        # Token bucket rate limiter
│   ├── pagination.ts          # Reddit pagination helpers
│   └── validators.ts          # Zod input validators
├── types/
│   ├── reddit.types.ts        # Reddit data model types
│   ├── apify.types.ts         # Apify actor I/O types
│   └── common.types.ts        # Shared types
├── config/
│   └── config.ts              # Env var loader + validator
├── constants/
│   └── reddit.constants.ts    # API URLs, sort types, error messages
├── middleware/
│   └── request.middleware.ts  # Axios interceptors (auth, logging)
└── index.ts                   # Main entrypoint + public API exports
```

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example configuration file:

```bash
cp .env.example .env
```
*(Edit `.env` — adding an `APIFY_TOKEN` is optional and only required if using the Apify wrapper. Reddit API usage requires no keys by default!)*

### 3. Run

```bash
# Development mode (ts-node-dev with hot reload)
npm run dev

# Build TypeScript
npm run build

# Run compiled output
npm run start
```

---

## 💻 Usage as a Library

```typescript
import { reddit, apify } from './src';

// ── Direct Reddit API (No API Key Required) ──────────────────────────────────

// Scrape subreddit posts
const { data } = await reddit.getSubredditPosts({
  subreddit: 'programming',
  sort: 'hot',
  limit: 50,
  autoPaginate: true, // Automatically fetches beyond 100 posts
});
console.log(data.posts);

// Scrape a post and its comments
const post = await reddit.getPost({
  postId: 'abc123',
  commentSort: 'top',
  commentLimit: 100,
});
console.log(post.data.post.title, post.data.comments);

// Scrape a user's profile and history
const user = await reddit.getUser({
  username: 'spez',
  includePosts: true,
  includeComments: true,
  limit: 25,
});

// Perform a search
const results = await reddit.search({
  query: 'typescript tips',
  sort: 'top',
  timeFilter: 'month',
  limit: 25,
});

// Get trending subreddits
const trending = await reddit.getTrending({ includeHotPosts: true, postsPerSubreddit: 5 });


// ── Apify Actor Wrapper (Requires APIFY_TOKEN) ──────────────────────────────

// Scrape massive volumes via Apify
const apifyPosts = await apify.scrapePosts(['programming', 'typescript'], {
  maxPostsPerSubreddit: 500,
  sort: 'top',
  timeFilter: 'week',
});
```

---

## ⚙️ Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `REDDIT_CLIENT_ID` | No | — | Reddit app client ID (OAuth2) |
| `REDDIT_CLIENT_SECRET` | No | — | Reddit app client secret (OAuth2) |
| `REDDIT_USERNAME` | No | — | Reddit account username |
| `REDDIT_PASSWORD` | No | — | Reddit account password |
| `REDDIT_USER_AGENT` | No | `RedditOpenScraper/1.0.0` | User-Agent string (required by Reddit) |
| `REDDIT_RATE_LIMIT_PER_MIN` | No | `60` | Requests/min (unauthenticated) |
| `REDDIT_RATE_LIMIT_AUTH_PER_MIN` | No | `100` | Requests/min (authenticated) |
| `APIFY_TOKEN` | No* | — | Apify API token (* required for Apify wrapper) |
| `LOG_LEVEL` | No | `info` | Winston log level |

---
## ⚖️ Rate Limits

The scraper respects Reddit's rate limits out of the box. It reads `X-Ratelimit-Remaining` and `X-Ratelimit-Reset` headers from responses and dynamically adjusts its request pacing.

| Mode | Limit | Notes |
|---|---|---|
| Unauthenticated | 60 req/min | Default for public data |
| OAuth2 (authenticated) | 100 req/min | Requires Reddit app credentials |

*(To setup OAuth2, go to Reddit App Preferences, create a script app, and copy the credentials to your `.env`)*

---

## 📜 License

MIT License

Copyright (c) 2026 Sayandeep Das

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
