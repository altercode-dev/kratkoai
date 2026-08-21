/**
 * Realtime delivery ports.
 *
 * Backed by the ChatRoom Durable Object today, and by WebSocket servers
 * fanning out over Redis pub/sub after the migration.
 *
 * Durable Objects guarantee a single instance per room; Redis pub/sub does
 * not. Nothing here may assume single-writer semantics, message ordering, or
 * in-memory state that survives between calls.
 */

export interface BroadcastEvent {
  type: string;
  [key: string]: unknown;
}

/**
 * Sending side. This is what business logic depends on, and it is
 * implementable everywhere: publish an event to whoever is listening.
 */
export interface RealtimeBroadcaster {
  broadcast(roomId: string, event: BroadcastEvent): Promise<void>;
}

/**
 * Accepting side, on platforms where the HTTP handler itself completes the
 * WebSocket upgrade by returning a 101 response — which is the Cloudflare
 * model, where the Durable Object hands back a `webSocket` on the response.
 *
 * Deliberately separate from RealtimeBroadcaster: on Node the upgrade is an
 * HTTP `upgrade` event handled by the server, not something a route can
 * return, so a Node adapter can implement broadcasting without pretending to
 * implement this.
 */
export interface RealtimeUpgradeHandler {
  connect(roomId: string, request: Request): Promise<Response>;
}
