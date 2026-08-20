import type { RateLimiter, RateLimitResult } from "../../ports";

/** Cloudflare rate limiting binding implementation of the rate limiter port. */
export class CloudflareRateLimiter implements RateLimiter {
  constructor(private limiter: RateLimit) {}

  async limit(key: string): Promise<RateLimitResult> {
    const { success } = await this.limiter.limit({ key });
    return { success };
  }
}
