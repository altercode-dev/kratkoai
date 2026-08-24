import type { RedisClient } from "../redis/client";
import type { RedisPubSub, PubSubHandler } from "../redis/pubsub";

/**
 * In-memory Redis for local development.
 *
 * DEVELOPMENT ONLY. State lives in one process, so nothing here survives a
 * restart and nothing is shared between replicas. It exists so the app can be
 * run and demonstrated on a laptop without Docker; the real deployment uses
 * Managed Redis through IoRedisClient.
 */
export class MemoryRedis implements RedisClient, RedisPubSub {
  private store = new Map<string, { value: string; expiresAt: number | null }>();
  private channels = new Map<string, Set<PubSubHandler>>();

  async get(key: string): Promise<string | null> {
    return this.live(key)?.value ?? null;
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<void> {
    this.store.set(key, {
      value,
      expiresAt: ttlSeconds && ttlSeconds > 0 ? Date.now() + ttlSeconds * 1000 : null,
    });
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }

  async incrementWithExpiry(key: string, ttlSeconds: number): Promise<number> {
    const existing = this.live(key);
    const next = existing ? Number(existing.value) + 1 : 1;

    this.store.set(key, {
      value: String(next),
      expiresAt: existing?.expiresAt ?? Date.now() + ttlSeconds * 1000,
    });
    return next;
  }

  async publish(channel: string, message: string): Promise<void> {
    for (const handler of this.channels.get(channel) ?? []) {
      try {
        handler(message);
      } catch {
        // One bad subscriber must not stop delivery to the others.
      }
    }
  }

  async subscribe(channel: string, handler: PubSubHandler): Promise<void> {
    const existing = this.channels.get(channel);
    if (existing) {
      existing.add(handler);
      return;
    }
    this.channels.set(channel, new Set([handler]));
  }

  async unsubscribe(channel: string): Promise<void> {
    this.channels.delete(channel);
  }

  private live(key: string) {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry;
  }
}
