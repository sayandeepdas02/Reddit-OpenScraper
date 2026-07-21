import axios, { AxiosInstance, AxiosRequestConfig } from 'axios';
import axiosRetry from 'axios-retry';
import { config } from '../config/config';
import { isRetryableHttpStatus } from '../utils/retry';
import { logger } from '../utils/logger';
import {
  attachRequestLogger,
  attachResponseLogger,
  attachAuthHeader,
} from '../middleware/request.middleware';
import {
  REDDIT_BASE_URL,
  REDDIT_OAUTH_BASE_URL,
  DEFAULT_HEADERS,
} from '../constants/reddit.constants';

// ---------------------------------------------------------------------------
// Factory: create a pre-configured Axios instance
// ---------------------------------------------------------------------------
function createAxiosInstance(
  baseURL: string,
  extraConfig?: AxiosRequestConfig,
): AxiosInstance {
  return axios.create({
    baseURL,
    timeout: config.http.timeoutMs,
    headers: {
      ...DEFAULT_HEADERS,
    },
    ...extraConfig,
  });
}

// ---------------------------------------------------------------------------
// Retry config (applied to all clients)
// ---------------------------------------------------------------------------
function attachRetry(instance: AxiosInstance): void {
  axiosRetry(instance, {
    retries: config.http.maxRetries,
    retryDelay: (retryCount, error) => {
      const base = config.http.retryDelayMs * Math.pow(2, retryCount - 1);
      const jitter = base * 0.3 * (Math.random() * 2 - 1);
      const delay = Math.max(0, Math.round(base + jitter));

      logger.warn(`Retrying request (attempt ${retryCount})`, {
        url: error.config?.url,
        status: error.response?.status,
        delayMs: delay,
      });

      return delay;
    },
    retryCondition: (error) => {
      if (!error.response) return true; // Network error → retry
      return isRetryableHttpStatus(error.response.status);
    },
  });
}

// ---------------------------------------------------------------------------
// Unauthenticated Reddit HTTP client (public .json endpoints)
// ---------------------------------------------------------------------------
const _unauthClient = createAxiosInstance(REDDIT_BASE_URL);
attachRetry(_unauthClient);
attachRequestLogger(_unauthClient);
attachResponseLogger(_unauthClient, false);
attachAuthHeader(_unauthClient, 'user-agent-only');

export const redditUnauthClient: AxiosInstance = _unauthClient;

// ---------------------------------------------------------------------------
// Authenticated Reddit HTTP client (OAuth2 endpoints)
// ---------------------------------------------------------------------------
const _authClient = createAxiosInstance(REDDIT_OAUTH_BASE_URL);
attachRetry(_authClient);
attachRequestLogger(_authClient);
attachResponseLogger(_authClient, true);
attachAuthHeader(_authClient, 'bearer');

export const redditAuthClient: AxiosInstance = _authClient;

// ---------------------------------------------------------------------------
// Generic HTTP client (for Apify and other external APIs)
// ---------------------------------------------------------------------------
const _genericClient = createAxiosInstance('');
attachRetry(_genericClient);
attachRequestLogger(_genericClient);
attachResponseLogger(_genericClient, false);

export const httpClient: AxiosInstance = _genericClient;

// ---------------------------------------------------------------------------
// Helper: GET with typed response
// ---------------------------------------------------------------------------
export async function httpGet<T>(
  client: AxiosInstance,
  url: string,
  params?: Record<string, unknown>,
): Promise<T> {
  const response = await client.get<T>(url, { params });
  return response.data;
}

// ---------------------------------------------------------------------------
// Helper: POST with typed response
// ---------------------------------------------------------------------------
export async function httpPost<T>(
  client: AxiosInstance,
  url: string,
  data?: unknown,
  config?: AxiosRequestConfig,
): Promise<T> {
  const response = await client.post<T>(url, data, config);
  return response.data;
}
