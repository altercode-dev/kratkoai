import type { RealtimeBroadcaster, BroadcastEvent } from "../../ports";
import type { RedisPubSub } from "./pubsub";

/**
 * Redis pub/sub replacement for the ChatRoom Durable Object.
 *
 * The Durable Object held every socket for a room in one instance's memory,
 * so a broadcast was a loop over a local set. With several API replicas, a
 * room's sockets are spread across processes, so a broadcast has to go
 * through Redis and each process delivers to the sockets it happens to hold.
 *
 * Consequences worth stating, because the Durable Object hid all of them:
 *
 * - Delivery is best-effort. Redis pub/sub has no persistence and no
 *   acknowledgements; a subscriber that is down when a message is published
 *   never sees it. The dashboard already reconciles by polling
 *   `/api/stream` for `lastUpdate`, so a dropped frame costs latency rather
 *   than correctness.
 * - Ordering holds per publishing connection, not globally.
 * - A client must be routed to a process that holds its socket, which is why
 *   the load balancer needs sticky sessions for the WebSocket path.
 */

export function roomChannel(roomId: string): string {
  return `kratkoai:room:${roomId}`;
}

export class RedisRealtimeBroadcaster implements RealtimeBroadcaster {
  constructor(private pubsub: RedisPubSub) {}

  async broadcast(roomId: string, event: BroadcastEvent): Promise<void> {
    await this.pubsub.publish(roomChannel(roomId), JSON.stringify(event));
  }
}

/** The subset of a WebSocket this code needs, so tests need no real socket. */
export interface SocketLike {
  send(data: string): void;
  readyState?: number;
}

/** WebSocket.OPEN. Sockets without a readyState are assumed open. */
const OPEN = 1;

/**
 * Per-process registry of the sockets this replica holds, bridged to Redis.
 *
 * One Redis subscription per room, created with the first local socket and
 * dropped with the last, so an idle replica holds no subscriptions.
 */
export class RoomRegistry {
  private rooms = new Map<string, Set<SocketLike>>();

  constructor(private pubsub: RedisPubSub) {}

  async join(roomId: string, socket: SocketLike): Promise<void> {
    const existing = this.rooms.get(roomId);

    if (existing) {
      existing.add(socket);
      return;
    }

    this.rooms.set(roomId, new Set([socket]));
    await this.pubsub.subscribe(roomChannel(roomId), (message) => {
      this.deliverLocally(roomId, message);
    });
  }

  async leave(roomId: string, socket: SocketLike): Promise<void> {
    const sockets = this.rooms.get(roomId);
    if (!sockets) return;

    sockets.delete(socket);
    if (sockets.size > 0) return;

    this.rooms.delete(roomId);
    await this.pubsub.unsubscribe(roomChannel(roomId));
  }

  localSocketCount(roomId: string): number {
    return this.rooms.get(roomId)?.size ?? 0;
  }

  private deliverLocally(roomId: string, message: string): void {
    const sockets = this.rooms.get(roomId);
    if (!sockets) return;

    for (const socket of sockets) {
      if (socket.readyState !== undefined && socket.readyState !== OPEN) continue;
      try {
        socket.send(message);
      } catch {
        // A socket that fails to send is already gone; its close handler
        // removes it. Failing here would deny the rest of the room.
      }
    }
  }
}
