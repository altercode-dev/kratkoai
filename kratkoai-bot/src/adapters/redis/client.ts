/**
 * Narrow Redis seam.
 *
 * Expressed as the four operations KratkoAI actually needs rather than raw
 * Redis commands, so the ioredis wrapper owns command syntax and tests can
 * substitute a faithful in-memory implementation without depending on a
 * mocking library pinned to an older ioredis major.
 */

export interface RedisClient {
  get(key: string): Promise<string | null>;

  /** Set a value, optionally expiring it after `ttlSeconds`. */
  set(key: string, value: string, ttlSeconds?: number): Promise<void>;

  del(key: string): Promise<void>;

  /**
   * Increment a counter and, only if it has no expiry yet, attach one.
   * Returns the value after incrementing.
   *
   * The expiry must be applied conditionally and in the same round trip:
   * setting it unconditionally would slide the window forward on every
   * request, and setting it in a second round trip risks leaving the counter
   * immortal if the process dies between the two.
   */
  incrementWithExpiry(key: string, ttlSeconds: number): Promise<number>;
}
