import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

// ---------------------------------------------------------------------------
// Config schema — validates all env vars at startup
// ---------------------------------------------------------------------------
const configSchema = z.object({
  // Reddit OAuth2 (optional)
  reddit: z.object({
    clientId: z.string().optional(),
    clientSecret: z.string().optional(),
    username: z.string().optional(),
    password: z.string().optional(),
    userAgent: z
      .string()
      .default('RedditOpenScraper/1.0.0 (by /u/yourusername)'),
    rateLimitPerMin: z.coerce.number().int().positive().default(60),
    rateLimitAuthPerMin: z.coerce.number().int().positive().default(100),
  }),

  // Apify (optional)
  apify: z.object({
    token: z.string().optional(),
    rateLimitPerMin: z.coerce.number().int().positive().default(20),
  }),

  // HTTP Client
  http: z.object({
    timeoutMs: z.coerce.number().int().positive().default(30_000),
    maxRetries: z.coerce.number().int().min(0).max(10).default(3),
    retryDelayMs: z.coerce.number().int().positive().default(1_000),
  }),

  // Scraper defaults
  scraper: z.object({
    defaultPostsLimit: z.coerce.number().int().positive().max(100).default(25),
    defaultSort: z
      .enum(['hot', 'new', 'top', 'rising', 'controversial'])
      .default('hot'),
    defaultTimeFilter: z
      .enum(['hour', 'day', 'week', 'month', 'year', 'all'])
      .default('week'),
  }),

  // Logging
  logging: z.object({
    level: z
      .enum(['error', 'warn', 'info', 'http', 'verbose', 'debug', 'silly'])
      .default('info'),
    file: z.string().default('logs/reddit-scraper.log'),
    consoleOnly: z
      .string()
      .transform((v) => v === 'true')
      .default('false'),
  }),
});

export type Config = z.infer<typeof configSchema>;

// ---------------------------------------------------------------------------
// Build and validate config
// ---------------------------------------------------------------------------
function loadConfig(): Config {
  const raw = {
    reddit: {
      clientId: process.env['REDDIT_CLIENT_ID'],
      clientSecret: process.env['REDDIT_CLIENT_SECRET'],
      username: process.env['REDDIT_USERNAME'],
      password: process.env['REDDIT_PASSWORD'],
      userAgent: process.env['REDDIT_USER_AGENT'],
      rateLimitPerMin: process.env['REDDIT_RATE_LIMIT_PER_MIN'],
      rateLimitAuthPerMin: process.env['REDDIT_RATE_LIMIT_AUTH_PER_MIN'],
    },
    apify: {
      token: process.env['APIFY_TOKEN'],
      rateLimitPerMin: process.env['APIFY_RATE_LIMIT_PER_MIN'],
    },
    http: {
      timeoutMs: process.env['HTTP_TIMEOUT_MS'],
      maxRetries: process.env['HTTP_MAX_RETRIES'],
      retryDelayMs: process.env['HTTP_RETRY_DELAY_MS'],
    },
    scraper: {
      defaultPostsLimit: process.env['DEFAULT_POSTS_LIMIT'],
      defaultSort: process.env['DEFAULT_SORT'],
      defaultTimeFilter: process.env['DEFAULT_TIME_FILTER'],
    },
    logging: {
      level: process.env['LOG_LEVEL'],
      file: process.env['LOG_FILE'],
      consoleOnly: process.env['LOG_CONSOLE_ONLY'],
    },
  };

  const result = configSchema.safeParse(raw);
  if (!result.success) {
    console.error('❌ Invalid configuration:', result.error.format());
    process.exit(1);
  }

  return result.data;
}

export const config = loadConfig();

/** Returns true when Reddit OAuth2 credentials are fully configured */
export function isRedditAuthConfigured(): boolean {
  const { clientId, clientSecret, username, password } = config.reddit;
  return Boolean(clientId && clientSecret && username && password);
}

/** Returns true when an Apify token is set */
export function isApifyConfigured(): boolean {
  return Boolean(config.apify.token);
}
