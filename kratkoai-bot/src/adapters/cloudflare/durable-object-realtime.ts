import type {
  RealtimeBroadcaster,
  RealtimeUpgradeHandler,
  BroadcastEvent,
} from "../../ports";

/**
 * ChatRoom Durable Object implementation of the realtime port.
 *
 * Durable Objects give exactly one instance per room name, with the sockets
 * held in that instance's memory. The Redis pub/sub replacement provides no
 * such guarantee, so callers must not depend on ordering or on the broadcast
 * having reached anyone.
 */
export class DurableObjectRealtime implements RealtimeBroadcaster, RealtimeUpgradeHandler {
  constructor(private namespace: DurableObjectNamespace) {}

  async broadcast(roomId: string, event: BroadcastEvent): Promise<void> {
    await this.room(roomId).fetch("http://do/broadcast", {
      method: "POST",
      body: JSON.stringify(event),
    });
  }

  async connect(roomId: string, request: Request): Promise<Response> {
    return this.room(roomId).fetch(request);
  }

  private room(roomId: string): DurableObjectStub {
    return this.namespace.get(this.namespace.idFromName(roomId));
  }
}
