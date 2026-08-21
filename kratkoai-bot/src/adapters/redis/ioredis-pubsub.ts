import { Redis, type RedisOptions } from "ioredis";
import type { RedisPubSub, PubSubHandler } from "./pubsub";

/**
 * ioredis-backed pub/sub.
 *
 * Uses two connections: a Redis client in subscriber mode may only issue
 * subscribe/unsubscribe commands, so publishing needs its own connection.
 */
export class IoRedisPubSub implements RedisPubSub {
  private publisher: Redis;
  private subscriber: Redis;
  private handlers = new Map<string, Set<PubSubHandler>>();

  constructor(options: RedisOptions) {
    this.publisher = new Redis(options);
    this.subscriber = new Redis(options);

    this.subscriber.on("message", (channel: string, message: string) => {
      for (const handler of this.handlers.get(channel) ?? []) {
        try {
          handler(message);
        } catch {
          // One bad subscriber must not stop delivery to the others.
        }
      }
    });
  }

  async publish(channel: string, message: string): Promise<void> {
    await this.publisher.publish(channel, message);
  }

  async subscribe(channel: string, handler: PubSubHandler): Promise<void> {
    const existing = this.handlers.get(channel);
    if (existing) {
      // Already subscribed on the wire; just add the local handler.
      existing.add(handler);
      return;
    }

    this.handlers.set(channel, new Set([handler]));
    await this.subscriber.subscribe(channel);
  }

  async unsubscribe(channel: string): Promise<void> {
    this.handlers.delete(channel);
    await this.subscriber.unsubscribe(channel);
  }

  async close(): Promise<void> {
    await Promise.all([this.publisher.quit(), this.subscriber.quit()]);
  }
}
