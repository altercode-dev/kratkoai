import type { RedisClient } from "../../src/adapters/redis/client";

interface Entry {
  value: string;
  /** Absolute expiry in ms, or null when the key has no TTL. */
  expiresAt: number | null;
}

/**
 * In-memory RedisClient for tests.
 *
 * Time is injected rather than real so TTL behaviour can be tested without
 * sleeping. Expiry is evaluated lazily on read, which is how Redis behaves
 * from a client's point of view.
 */
export class FakeRedis implements RedisClient {
  private store = new Map<string, Entry>();
  private clock: number;

  constructor(startMillis = 1_700_000_000_000) {
    this.clock = startMillis;
  }

  now = (): number => this.clock;

  advance(millis: number): void {
    this.clock += millis;
  }

  async get(key: string): Promise<string | null> {
    const entry = this.live(key);
    return entry ? entry.value : null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds && ttlSeconds > 0 ? this.clock + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async incrementWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    const entry = this.live(key);
    const next = entry ? Number(entry.value) + 1 : 1;

    this.store.set(key, {
      value: String(next),
      // Matches EXPIRE ... NX: an existing TTL is left alone, so the window
      // does not slide forward on each increment.
      expiresAt: entry?.expiresAt ?? this.clock + ttlSeconds * 1000,
    });

    return next;
  }

  /** Test-only: remaining TTL in seconds, -1 when none, null when absent. */
  ttl(key: string): number | null {
    const entry = this.live(key);
    if (!entry) return null;
    if (entry.expiresAt === null) return -1;
    return Math.ceil((entry.expiresAt - this.clock) / 1000);
  }

  get size(): number {
    for (const key of [...this.store.keys()]) this.live(key);
    return this.store.size;
  }

  private live(key: string): Entry | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= this.clock) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }
}
