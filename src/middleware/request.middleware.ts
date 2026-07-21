import axios, {
  AxiosInstance,
  AxiosRequestConfig,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { config } from '../config/config';
import { logger } from '../utils/logger';
import { applyRedditRateLimitHeaders } from '../utils/rate-limiter';

// ---------------------------------------------------------------------------
// Reddit OAuth2 token cache
// ---------------------------------------------------------------------------
interface OAuthToken {
  accessToken: string;
  expiresAt: number; // epoch ms
}

let cachedToken: OAuthToken | null = null;

async function fetchOAuthToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 30_000) {
    return cachedToken.accessToken;
  }

  const { clientId, clientSecret, username, password } = config.reddit;
  if (!clientId || !clientSecret || !username || !password) {
    throw new Error('Reddit OAuth2 credentials not configured.');
  }

  const response = await axios.post(
    'https://www.reddit.com/api/v1/access_token',
    new URLSearchParams({
      grant_type: 'password',
      username,
      password,
    }),
    {
      auth: { username: clientId, password: clientSecret },
      headers: {
        'User-Agent': config.reddit.userAgent,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    },
  );

  const { access_token, expires_in } = response.data as {
    access_token: string;
    expires_in: number;
  };

  cachedToken = {
    accessToken: access_token,
    expiresAt: Date.now() + expires_in * 1_000,
  };

  logger.info('Reddit OAuth2 token refreshed', {
    expiresIn: `${expires_in}s`,
  });

  return cachedToken.accessToken;
}

/** Clears the cached OAuth2 token (useful after 401 responses) */
export function clearOAuthToken(): void {
  cachedToken = null;
}

// ---------------------------------------------------------------------------
// Request logging interceptor
// ---------------------------------------------------------------------------
export function attachRequestLogger(instance: AxiosInstance): void {
  instance.interceptors.request.use(
    (req: InternalAxiosRequestConfig) => {
      logger.http(`→ ${req.method?.toUpperCase()} ${req.url}`, {
        params: req.params,
      });
      (req as InternalAxiosRequestConfig & { _startTime: number })._startTime =
        Date.now();
      return req;
    },
    (error) => {
      logger.error('Request error', { error: (error as Error).message });
      return Promise.reject(error as Error);
    },
  );
}

// ---------------------------------------------------------------------------
// Response logging + rate-limit header interceptor
// ---------------------------------------------------------------------------
export function attachResponseLogger(
  instance: AxiosInstance,
  authenticated = false,
): void {
  instance.interceptors.response.use(
    async (res: AxiosResponse) => {
      const req = res.config as AxiosRequestConfig & { _startTime?: number };
      const durationMs = req._startTime ? Date.now() - req._startTime : -1;

      logger.http(
        `← ${res.status} ${res.config.method?.toUpperCase()} ${res.config.url}`,
        { durationMs },
      );

      // Respect Reddit's rate limit headers
      await applyRedditRateLimitHeaders(
        res.headers as Record<string, string | undefined>,
        authenticated,
      );

      return res;
    },
    async (error) => {
      if (axios.isAxiosError(error) && error.response) {
        logger.warn(
          `← ${error.response.status} ${error.config?.method?.toUpperCase()} ${error.config?.url}`,
          { data: error.response.data },
        );

        // Auto-refresh token on 401
        if (
          error.response.status === 401 &&
          authenticated &&
          error.config
        ) {
          logger.info('Received 401 — refreshing OAuth2 token and retrying');
          clearOAuthToken();
          const token = await fetchOAuthToken();
          error.config.headers = error.config.headers ?? {};
          error.config.headers['Authorization'] = `Bearer ${token}`;
          return axios(error.config);
        }
      } else {
        logger.error('Response error', { message: (error as Error).message });
      }
      return Promise.reject(error as Error);
    },
  );
}

// ---------------------------------------------------------------------------
// Auth header injector
// ---------------------------------------------------------------------------
export function attachAuthHeader(
  instance: AxiosInstance,
  mode: 'bearer' | 'user-agent-only',
): void {
  instance.interceptors.request.use(async (req: InternalAxiosRequestConfig) => {
    req.headers = req.headers ?? {};
    req.headers['User-Agent'] = config.reddit.userAgent;

    if (mode === 'bearer') {
      const token = await fetchOAuthToken();
      req.headers['Authorization'] = `Bearer ${token}`;
    }

    return req;
  });
}

export { fetchOAuthToken };
