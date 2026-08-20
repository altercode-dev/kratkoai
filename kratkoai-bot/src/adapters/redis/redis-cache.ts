import type { CachePort, CachePutOptions } from "../../ports";
import type { RedisClient } from "./client";

/**
 * Redis implementation of the cache port, replacing Cloudflare KV.
 *
 * Scope note: this holds bot tokens, webhook secrets and rate limit counters
 * — values that are genuinely cache- or session-shaped. The chat and
 * knowledge blobs that KV also carried belong in PostgreSQL and are not
 * ported here. See docs/MIGRATION_FINDINGS.md finding 4.
 */
export class RedisCache implements CachePort {
  constructor(
    private redis: RedisClient,
    private keyPrefix = "kratkoai:",
  ) {}

  async get(key: string): Promise<string | null> {
    return this.redis.get(this.prefixed(key));
  }

  async put(key: string, value: string, options?: CachePutOptions): Promise<void> {
    await this.redis.set(this.prefixed(key), value, options?.expirationTtlSeconds);
  }

  async delete(key: string): Promise<void> {
    await this.redis.del(this.prefixed(key));
  }

  private prefixed(key: string): string {
    return `${this.keyPrefix}${key}`;
  }
}
