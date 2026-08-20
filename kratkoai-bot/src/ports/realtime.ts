/**
 * Realtime broadcast port.
 *
 * Backed by the ChatRoom Durable Object today, and by WebSocket servers
 * fanning out over Redis pub/sub after the migration.
 *
 * Durable Objects guarantee a single instance per room; Redis pub/sub does
 * not. Nothing here may assume single-writer semantics or in-memory state
 * that survives between calls.
 */

export interface BroadcastEvent {
  type: string;
  [key: string]: unknown;
}

export interface RealtimeBroadcaster {
  /** Deliver an event to every client currently subscribed to a room. */
  broadcast(roomId: string, event: BroadcastEvent): Promise<void>;
}
