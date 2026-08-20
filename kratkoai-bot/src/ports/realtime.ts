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

  /**
   * Complete a WebSocket upgrade for a room.
   *
   * The Durable Object adapter forwards the request to the room's stub, which
   * returns a 101. The Redis replacement proxies to a WebSocket server chosen
   * by the load balancer's sticky session.
   */
  connect(roomId: string, request: Request): Promise<Response>;
}
