import type { RealtimeBroadcaster, BroadcastEvent } from "../../ports";

/**
 * ChatRoom Durable Object implementation of the realtime port.
 *
 * Durable Objects give exactly one instance per room name, with the sockets
 * held in that instance's memory. The Redis pub/sub replacement provides no
 * such guarantee, so callers must not depend on ordering or on the broadcast
 * having reached anyone.
 */
export class DurableObjectRealtime implements RealtimeBroadcaster {
  constructor(private namespace: DurableObjectNamespace) {}

  async broadcast(roomId: string, event: BroadcastEvent): Promise<void> {
    const id = this.namespace.idFromName(roomId);
    const stub = this.namespace.get(id);
    await stub.fetch("http://do/broadcast", {
      method: "POST",
      body: JSON.stringify(event),
    });
  }
}
