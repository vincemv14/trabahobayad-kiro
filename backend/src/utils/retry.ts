// =============================================================================
// TrabahoBayad Backend — Retry Utility with Exponential Backoff
// =============================================================================

import type { RetryServiceConfig } from '../types/index.js';

/**
 * Options for the retry function.
 */
export interface RetryOptions {
  maxRetries: number;
  baseInterval: number;   // milliseconds
  cap: number;            // milliseconds
  strategy?: 'exponential' | 'fixed';
}

/**
 * Result of a retry operation, including attempt count and success/failure info.
 */
export interface RetryResult<T> {
  success: boolean;
  result?: T;
  error?: Error;
  attempts: number;
}

/**
 * Calculates the backoff delay for a given attempt using exponential backoff.
 *
 * Formula: delay = min(baseInterval * 2^(attempt - 1), cap)
 *
 * @param attempt - The attempt number (1-based)
 * @param baseInterval - Base delay in milliseconds
 * @param cap - Maximum delay in milliseconds
 * @returns The computed delay in milliseconds
 */
export function calculateBackoffDelay(
  attempt: number,
  baseInterval: number,
  cap: number
): number {
  const delay = baseInterval * Math.pow(2, attempt - 1);
  return Math.min(delay, cap);
}

/**
 * Calculates the delay for a given attempt based on the strategy.
 *
 * - 'exponential': delay = min(baseInterval * 2^(attempt - 1), cap)
 * - 'fixed': delay = baseInterval (constant)
 *
 * @param attempt - The attempt number (1-based)
 * @param options - Retry configuration options
 * @returns The computed delay in milliseconds
 */
export function calculateDelay(attempt: number, options: RetryOptions): number {
  const strategy = options.strategy ?? 'exponential';

  if (strategy === 'fixed') {
    return options.baseInterval;
  }

  return calculateBackoffDelay(attempt, options.baseInterval, options.cap);
}

/**
 * A generic sleep utility that returns a Promise resolving after the given ms.
 */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Executes an async function with retry logic using exponential backoff or fixed delay.
 *
 * The function will be attempted once initially, and retried up to `maxRetries`
 * additional times on failure. Between retries, the function waits according to
 * the configured strategy:
 * - exponential: delay = min(baseInterval * 2^(attempt-1), cap)
 * - fixed: delay = baseInterval
 *
 * @param fn - The async function to execute
 * @param options - Retry configuration (can use RetryServiceConfig directly)
 * @returns A RetryResult containing success status, result/error, and attempt count
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions | RetryServiceConfig
): Promise<RetryResult<T>> {
  const maxRetries = options.maxRetries;
  const retryOptions: RetryOptions = {
    maxRetries: options.maxRetries,
    baseInterval: options.baseInterval,
    cap: options.cap,
    strategy: options.strategy ?? 'exponential',
  };

  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      const result = await fn();
      return {
        success: true,
        result,
        attempts: attempt,
      };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));

      // If we've exhausted all retries (initial attempt + maxRetries), stop
      if (attempt > maxRetries) {
        break;
      }

      // Wait before next retry
      const delay = calculateDelay(attempt, retryOptions);
      await sleep(delay);
    }
  }

  return {
    success: false,
    error: lastError,
    attempts: maxRetries + 1,
  };
}
