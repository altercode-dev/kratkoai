import type { RedisPubSub, PubSubHandler } from "../../src/adapters/redis/pubsub";

/**
 * In-memory RedisPubSub for tests.
 *
 * Delivery is synchronous, which is fine for testing fan-out logic. It does
 * NOT model the properties that make Redis pub/sub different from a Durable
 * Object — no dropped messages, no cross-process ordering. Those belong in an
 * integration test against a real Redis.
 */
export class FakePubSub implements RedisPubSub {
  private handlers = new Map<string, Set<PubSubHandler>>();

  published: Array<{ channel: string; message: string }> = [];

  async publish(channel: string, message: string): Promise<void> {
    this.published.push({ channel, message });
    for (const handler of this.handlers.get(channel) ?? []) handler(message);
  }

  async subscribe(channel: string, handler: PubSubHandler): Promise<void> {
    const existing = this.handlers.get(channel);
    if (existing) {
      existing.add(handler);
      return;
    }
    this.handlers.set(channel, new Set([handler]));
  }

  async unsubscribe(channel: string): Promise<void> {
    this.handlers.delete(channel);
  }

  get subscribedChannels(): string[] {
    return [...this.handlers.keys()];
  }
}

/** Records what a connected client received. */
export class FakeSocket {
  received: string[] = [];

  constructor(public readyState = 1) {}

  send(data: string): void {
    if (this.readyState !== 1) throw new Error("socket is not open");
    this.received.push(data);
  }

  get events(): Array<Record<string, unknown>> {
    return this.received.map((r) => JSON.parse(r));
  }
}
