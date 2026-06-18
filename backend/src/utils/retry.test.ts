// =============================================================================
// TrabahoBayad Backend — Retry Utility Unit Tests
// =============================================================================

import { describe, it, expect, vi } from 'vitest';
import { calculateBackoffDelay, calculateDelay, withRetry } from './retry.js';
import type { RetryOptions } from './retry.js';

describe('calculateBackoffDelay', () => {
  it('returns baseInterval for attempt 1', () => {
    expect(calculateBackoffDelay(1, 5000, 60000)).toBe(5000);
  });

  it('doubles the interval for each subsequent attempt', () => {
    expect(calculateBackoffDelay(2, 5000, 60000)).toBe(10000);
    expect(calculateBackoffDelay(3, 5000, 60000)).toBe(20000);
    expect(calculateBackoffDelay(4, 5000, 60000)).toBe(40000);
  });

  it('caps the delay at the cap value', () => {
    expect(calculateBackoffDelay(5, 5000, 60000)).toBe(60000);
    expect(calculateBackoffDelay(10, 5000, 60000)).toBe(60000);
  });

  it('handles cap equal to baseInterval (fixed-like)', () => {
    expect(calculateBackoffDelay(1, 1000, 1000)).toBe(1000);
    expect(calculateBackoffDelay(3, 1000, 1000)).toBe(1000);
  });

  it('works with SMS config values (5s base, 60s cap)', () => {
    expect(calculateBackoffDelay(1, 5000, 60000)).toBe(5000);
    expect(calculateBackoffDelay(2, 5000, 60000)).toBe(10000);
    expect(calculateBackoffDelay(3, 5000, 60000)).toBe(20000);
  });

  it('works with disbursement config values (30s base, 240s cap)', () => {
    expect(calculateBackoffDelay(1, 30000, 240000)).toBe(30000);
    expect(calculateBackoffDelay(2, 30000, 240000)).toBe(60000);
    expect(calculateBackoffDelay(3, 30000, 240000)).toBe(120000);
    expect(calculateBackoffDelay(4, 30000, 240000)).toBe(240000);
  });

  it('works with socket config values (1s base, 30s cap)', () => {
    expect(calculateBackoffDelay(1, 1000, 30000)).toBe(1000);
    expect(calculateBackoffDelay(2, 1000, 30000)).toBe(2000);
    expect(calculateBackoffDelay(3, 1000, 30000)).toBe(4000);
    expect(calculateBackoffDelay(4, 1000, 30000)).toBe(8000);
    expect(calculateBackoffDelay(5, 1000, 30000)).toBe(16000);
    expect(calculateBackoffDelay(6, 1000, 30000)).toBe(30000);
  });
});

describe('calculateDelay', () => {
  it('uses exponential strategy by default', () => {
    const options: RetryOptions = { maxRetries: 3, baseInterval: 5000, cap: 60000 };
    expect(calculateDelay(1, options)).toBe(5000);
    expect(calculateDelay(2, options)).toBe(10000);
  });

  it('uses fixed strategy when specified', () => {
    const options: RetryOptions = { maxRetries: 3, baseInterval: 1000, cap: 1000, strategy: 'fixed' };
    expect(calculateDelay(1, options)).toBe(1000);
    expect(calculateDelay(2, options)).toBe(1000);
    expect(calculateDelay(3, options)).toBe(1000);
  });

  it('uses exponential strategy when explicitly specified', () => {
    const options: RetryOptions = { maxRetries: 3, baseInterval: 5000, cap: 60000, strategy: 'exponential' };
    expect(calculateDelay(1, options)).toBe(5000);
    expect(calculateDelay(3, options)).toBe(20000);
  });
});

describe('withRetry', () => {
  it('returns success on first attempt if function succeeds', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    const result = await withRetry(fn, { maxRetries: 3, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(true);
    expect(result.result).toBe('ok');
    expect(result.attempts).toBe(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on failure and succeeds on second attempt', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('ok');

    const result = await withRetry(fn, { maxRetries: 3, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(true);
    expect(result.result).toBe('ok');
    expect(result.attempts).toBe(2);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('returns failure after all retries exhausted', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('always fails'));

    const result = await withRetry(fn, { maxRetries: 3, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(false);
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toBe('always fails');
    expect(result.attempts).toBe(4); // 1 initial + 3 retries
    expect(fn).toHaveBeenCalledTimes(4);
  });

  it('returns correct attempt count when succeeding on last retry', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockRejectedValueOnce(new Error('fail 3'))
      .mockResolvedValue('finally');

    const result = await withRetry(fn, { maxRetries: 3, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(true);
    expect(result.result).toBe('finally');
    expect(result.attempts).toBe(4);
  });

  it('handles non-Error throws by wrapping in Error', async () => {
    const fn = vi.fn().mockRejectedValue('string error');

    const result = await withRetry(fn, { maxRetries: 0, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(false);
    expect(result.error).toBeInstanceOf(Error);
    expect(result.error?.message).toBe('string error');
    expect(result.attempts).toBe(1);
  });

  it('works with zero maxRetries (no retries, just one attempt)', async () => {
    const fn = vi.fn().mockRejectedValue(new Error('fail'));

    const result = await withRetry(fn, { maxRetries: 0, baseInterval: 10, cap: 100 });

    expect(result.success).toBe(false);
    expect(result.attempts).toBe(1);
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('accepts RetryServiceConfig directly', async () => {
    const fn = vi.fn().mockResolvedValue('result');
    const config = { maxRetries: 3, baseInterval: 5000, cap: 60000, strategy: 'exponential' as const };

    const result = await withRetry(fn, config);

    expect(result.success).toBe(true);
    expect(result.result).toBe('result');
  });

  it('uses fixed delay strategy when specified', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('fail'))
      .mockResolvedValue('ok');

    const start = Date.now();
    const result = await withRetry(fn, { maxRetries: 3, baseInterval: 50, cap: 50, strategy: 'fixed' });
    const elapsed = Date.now() - start;

    expect(result.success).toBe(true);
    expect(result.attempts).toBe(2);
    // Should have waited approximately 50ms (fixed) between attempts
    expect(elapsed).toBeGreaterThanOrEqual(40);
  });
});
