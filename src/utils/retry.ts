import { logger } from './logger';

// ---------------------------------------------------------------------------
// Retry Configuration
// ---------------------------------------------------------------------------
export interface RetryOptions {
  /** Maximum number of attempts (including the initial attempt) */
  maxAttempts?: number;
  /** Base delay in milliseconds (doubles each retry) */
  baseDelayMs?: number;
  /** Maximum delay cap in milliseconds */
  maxDelayMs?: number;
  /** Jitter factor 0–1 (adds randomness to prevent thundering herd) */
  jitter?: number;
  /** Optional predicate — return true if the error is retryable */
  isRetryable?: (error: unknown) => boolean;
  /** Optional callback invoked before each retry */
  onRetry?: (attempt: number, error: unknown, delayMs: number) => void;
}

const DEFAULT_OPTIONS: Required<RetryOptions> = {
  maxAttempts: 3,
  baseDelayMs: 1_000,
  maxDelayMs: 30_000,
  jitter: 0.3,
  isRetryable: () => true,
  onRetry: (attempt, _error, delayMs) => {
    logger.warn(`Retry attempt ${attempt} — waiting ${delayMs}ms`, {
      attempt,
      delayMs,
    });
  },
};

// ---------------------------------------------------------------------------
// Sleep helper
// ---------------------------------------------------------------------------
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// ---------------------------------------------------------------------------
// Exponential backoff with jitter
// ---------------------------------------------------------------------------
function calcDelay(attempt: number, opts: Required<RetryOptions>): number {
  // 2^(attempt-1) * baseDelay
  const exponential = Math.pow(2, attempt - 1) * opts.baseDelayMs;
  const capped = Math.min(exponential, opts.maxDelayMs);
  // Add jitter: ±jitter% of the delay
  const jitter = capped * opts.jitter * (Math.random() * 2 - 1);
  return Math.max(0, Math.round(capped + jitter));
}

// ---------------------------------------------------------------------------
// Main retry wrapper
// ---------------------------------------------------------------------------
export async function withRetry<T>(
  fn: () => Promise<T>,
  options?: RetryOptions,
): Promise<T> {
  const opts: Required<RetryOptions> = { ...DEFAULT_OPTIONS, ...options };

  let lastError: unknown;

  for (let attempt = 1; attempt <= opts.maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      // Don't retry on the last attempt
      if (attempt === opts.maxAttempts) break;

      // Check if the error is retryable
      if (!opts.isRetryable(error)) {
        logger.debug('Error is not retryable — aborting retry loop', {
          attempt,
        });
        break;
      }

      const delayMs = calcDelay(attempt, opts);
      opts.onRetry(attempt, error, delayMs);
      await sleep(delayMs);
    }
  }

  throw lastError;
}

// ---------------------------------------------------------------------------
// HTTP status code helpers
// ---------------------------------------------------------------------------

/** Returns true for transient HTTP errors that should be retried */
export function isRetryableHttpStatus(status: number): boolean {
  return (
    status === 429 || // Too Many Requests
    status === 500 || // Internal Server Error
    status === 502 || // Bad Gateway
    status === 503 || // Service Unavailable
    status === 504    // Gateway Timeout
  );
}
