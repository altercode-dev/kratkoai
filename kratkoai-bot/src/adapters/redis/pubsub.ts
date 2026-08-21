/**
 * Redis pub/sub seam.
 *
 * Separate from RedisClient because a Redis connection in subscriber mode
 * cannot serve normal commands — implementations need two connections, and
 * that detail should not leak into callers.
 */

export type PubSubHandler = (message: string) => void;

export interface RedisPubSub {
  publish(channel: string, message: string): Promise<void>;

  /** Begin receiving messages for a channel. Safe to call more than once. */
  subscribe(channel: string, handler: PubSubHandler): Promise<void>;

  /** Stop receiving messages for a channel. */
  unsubscribe(channel: string): Promise<void>;
}
