/**
 * Retry-with-backoff for the ProductAPI → Twitch calls (research.md R7,
 * contracts/product-api.md → Política de resiliência). Twitch rate limits (429)
 * and network timeouts are transient and worth retrying; 401 is never retried.
 */

/** Transient error codes that justify a retry (timeout/connection resets). */
const RETRIABLE_CODES = new Set([
  'ETIMEDOUT',
  'ECONNRESET',
  'UND_ERR_CONNECT_TIMEOUT',
  'UND_ERR_SOCKET',
]);

/** True when the failure is transient: Twitch rate limit (429) or a timeout. */
export function isRetriable(error) {
  if (!error) {
    return false;
  }

  return error.status === 429 || RETRIABLE_CODES.has(error.code);
}

/** Resolves after `ms` milliseconds. */
export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Runs `operation` up to `maxAttempts` times. A retriable failure waits with
 * exponential backoff (`baseDelayMs * 2^(attempt-1)`) before the next attempt;
 * a non-retriable failure (e.g. 401) rethrows immediately (FR-013).
 */
export async function withRetry(operation, options = {}) {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 300;

  let lastError;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;

      if (!isRetriable(error) || attempt === maxAttempts) {
        throw error;
      }

      await delay(baseDelayMs * 2 ** (attempt - 1));
    }
  }

  throw lastError;
}
