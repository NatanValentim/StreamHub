import { jest } from '@jest/globals';
import { isRetriable, withRetry } from './retry.mjs';

describe('isRetriable', () => {
  it('retries Twitch rate limits (429) and timeouts', () => {
    expect(isRetriable({ status: 429 })).toBe(true);
    expect(isRetriable({ code: 'ETIMEDOUT' })).toBe(true);
    expect(isRetriable({ code: 'ECONNRESET' })).toBe(true);
  });

  it('does not retry 401 or other non-transient errors', () => {
    expect(isRetriable({ status: 401 })).toBe(false);
    expect(isRetriable({ status: 500 })).toBe(false);
    expect(isRetriable(null)).toBe(false);
  });
});

describe('withRetry', () => {
  it('returns the result on the first success', async () => {
    const operation = jest.fn().mockResolvedValue('ok');

    await expect(withRetry(operation, { baseDelayMs: 0 })).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(1);
  });

  it('retries a transient failure and then succeeds', async () => {
    const operation = jest.fn().mockRejectedValueOnce({ status: 429 }).mockResolvedValue('ok');

    await expect(withRetry(operation, { baseDelayMs: 0 })).resolves.toBe('ok');
    expect(operation).toHaveBeenCalledTimes(2);
  });

  it('gives up after 3 attempts and rethrows', async () => {
    const operation = jest.fn().mockRejectedValue({ status: 429 });

    await expect(withRetry(operation, { baseDelayMs: 0 })).rejects.toEqual({ status: 429 });
    expect(operation).toHaveBeenCalledTimes(3);
  });

  it('does not retry a non-transient failure (401)', async () => {
    const operation = jest.fn().mockRejectedValue({ status: 401 });

    await expect(withRetry(operation, { baseDelayMs: 0 })).rejects.toEqual({ status: 401 });
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
