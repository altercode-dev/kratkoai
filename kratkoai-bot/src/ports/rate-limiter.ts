/**
 * Rate limiter port.
 *
 * Backed by the Cloudflare rate limiting binding today, a Redis token
 * bucket after the migration.
 *
 * Callers fail open: a limiter that throws must not take the API down.
 */

export interface RateLimitResult {
  success: boolean;
}

export interface RateLimiter {
  limit(key: string): Promise<RateLimitResult>;
}
