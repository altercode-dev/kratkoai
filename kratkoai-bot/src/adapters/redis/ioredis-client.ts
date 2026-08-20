import { Redis, type RedisOptions } from "ioredis";
import type { RedisClient } from "./client";

/**
 * Production RedisClient backed by ioredis.
 *
 * Yandex Managed Redis is Valkey-compatible and speaks the same protocol;
 * connection details (TLS, sentinel, auth) come in through RedisOptions.
 */
export class IoRedisClient implements RedisClient {
  private redis: Redis;

  constructor(options: RedisOptions | Redis) {
    this.redis = options instanceof Redis ? options : new Redis(options);
  }

  async get(key: string): Promise<string | null> {
    return this.redis.get(key);
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.redis.set(key, value, "EX", ttlSeconds);
      return;
    }
    await this.redis.set(key, value);
  }

  async del(key: string): Promise<void> {
    await this.redis.del(key);
  }

  async incrementWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    // EXPIRE ... NX only sets a TTL when the key has none, so the window is
    // anchored to the first request rather than sliding on every hit.
    const [incrResult] = await this.redis
      .multi()
      .incr(key)
      .expire(key, ttlSeconds, "NX")
      .exec() as Array<[Error | null, unknown]>;

    const [error, value] = incrResult;
    if (error) throw error;
    return Number(value);
  }

  async close(): Promise<void> {
    await this.redis.quit();
  }
}
