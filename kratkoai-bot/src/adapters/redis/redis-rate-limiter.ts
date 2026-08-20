import type { RateLimiter, RateLimitResult } from "../../ports";
import type { RedisClient } from "./client";

export interface RateLimitConfig {
  /** Requests permitted per window. */
  limit: number;
  /** Window length in seconds. */
  periodSeconds: number;
}

/**
 * Fixed-window rate limiter on Redis, replacing the Cloudflare rate limiting
 * binding.
 *
 * Fixed window rather than sliding, because that is what the Cloudflare
 * binding did (`{ limit: 100, period: 60 }` in wrangler.jsonc) and this phase
 * is a like-for-like replacement. The known trade-off is burst tolerance at a
 * window boundary: a caller can spend its full allowance at the end of one
 * window and again at the start of the next. For a support dashboard that is
 * acceptable; if it stops being acceptable, a sliding window log is the
 * upgrade, not a tweak to this one.
 *
 * The window key embeds the bucket number, so counters expire on their own
 * even if a TTL is ever missed.
 */
export class RedisRateLimiter implements RateLimiter {
  constructor(
    private redis: RedisClient,
    private config: RateLimitConfig,
    private now: () => number = Date.now,
  ) {}

  async limit(key: string): Promise<RateLimitResult> {
    const bucket = Math.floor(this.now() / 1000 / this.config.periodSeconds);
    const windowKey = `ratelimit:${key}:${bucket}`;

    const count = await this.redis.incrementWithExpiry(windowKey, this.config.periodSeconds);

    return { success: count <= this.config.limit };
  }
}
