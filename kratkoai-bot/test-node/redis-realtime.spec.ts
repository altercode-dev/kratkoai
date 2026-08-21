import { describe, it, expect, beforeEach } from "vitest";
import {
  RedisRealtimeBroadcaster,
  RoomRegistry,
  roomChannel,
} from "../src/adapters/redis/redis-realtime";
import { FakePubSub, FakeSocket } from "./helpers/fake-pubsub";

describe("RedisRealtimeBroadcaster", () => {
  let pubsub: FakePubSub;
  let broadcaster: RedisRealtimeBroadcaster;

  beforeEach(() => {
    pubsub = new FakePubSub();
    broadcaster = new RedisRealtimeBroadcaster(pubsub);
  });

  it("publishes an event to the room's channel", async () => {
    await broadcaster.broadcast("org:abc", { type: "new:message", chatId: "42" });

    expect(pubsub.published).toEqual([
      {
        channel: "kratkoai:room:org:abc",
        message: JSON.stringify({ type: "new:message", chatId: "42" }),
      },
    ]);
  });

  it("keeps rooms on separate channels", async () => {
    await broadcaster.broadcast("org:abc", { type: "a" });
    await broadcaster.broadcast("org:xyz", { type: "b" });

    expect(pubsub.published.map((p) => p.channel)).toEqual([
      "kratkoai:room:org:abc",
      "kratkoai:room:org:xyz",
    ]);
  });

  it("does not require a listener", async () => {
    // Redis pub/sub drops messages with no subscriber. Publishing into an
    // empty room must not throw — the dashboard reconciles by polling.
    await expect(broadcaster.broadcast("empty", { type: "x" })).resolves.toBeUndefined();
  });
});

describe("RoomRegistry", () => {
  let pubsub: FakePubSub;
  let registry: RoomRegistry;
  let broadcaster: RedisRealtimeBroadcaster;

  beforeEach(() => {
    pubsub = new FakePubSub();
    registry = new RoomRegistry(pubsub);
    broadcaster = new RedisRealtimeBroadcaster(pubsub);
  });

  it("delivers a published event to a joined socket", async () => {
    const socket = new FakeSocket();
    await registry.join("org:abc", socket);

    await broadcaster.broadcast("org:abc", { type: "new:message", chatId: "1" });

    expect(socket.events).toEqual([{ type: "new:message", chatId: "1" }]);
  });

  it("delivers to every socket in the room", async () => {
    const a = new FakeSocket();
    const b = new FakeSocket();
    await registry.join("org:abc", a);
    await registry.join("org:abc", b);

    await broadcaster.broadcast("org:abc", { type: "ping" });

    expect(a.events).toHaveLength(1);
    expect(b.events).toHaveLength(1);
  });

  it("does not leak events between tenants", async () => {
    const mine = new FakeSocket();
    const theirs = new FakeSocket();
    await registry.join("org:abc", mine);
    await registry.join("org:xyz", theirs);

    await broadcaster.broadcast("org:abc", { type: "secret" });

    expect(mine.events).toHaveLength(1);
    expect(theirs.events).toHaveLength(0);
  });

  it("subscribes once per room, not once per socket", async () => {
    await registry.join("org:abc", new FakeSocket());
    await registry.join("org:abc", new FakeSocket());
    await registry.join("org:abc", new FakeSocket());

    expect(pubsub.subscribedChannels).toEqual([roomChannel("org:abc")]);
    expect(registry.localSocketCount("org:abc")).toBe(3);
  });

  it("keeps the subscription while any socket remains", async () => {
    const a = new FakeSocket();
    const b = new FakeSocket();
    await registry.join("org:abc", a);
    await registry.join("org:abc", b);

    await registry.leave("org:abc", a);

    expect(pubsub.subscribedChannels).toEqual([roomChannel("org:abc")]);
    await broadcaster.broadcast("org:abc", { type: "still-here" });
    expect(b.events).toHaveLength(1);
  });

  it("unsubscribes when the last socket leaves", async () => {
    const socket = new FakeSocket();
    await registry.join("org:abc", socket);
    await registry.leave("org:abc", socket);

    expect(pubsub.subscribedChannels).toEqual([]);
    expect(registry.localSocketCount("org:abc")).toBe(0);
  });

  it("stops delivering to a socket that has left", async () => {
    const socket = new FakeSocket();
    await registry.join("org:abc", socket);
    await registry.leave("org:abc", socket);

    await broadcaster.broadcast("org:abc", { type: "after-leave" });

    expect(socket.events).toHaveLength(0);
  });

  it("skips sockets that are no longer open", async () => {
    const open = new FakeSocket(1);
    const closing = new FakeSocket(2); // CLOSING
    await registry.join("org:abc", open);
    await registry.join("org:abc", closing);

    await broadcaster.broadcast("org:abc", { type: "x" });

    expect(open.events).toHaveLength(1);
    expect(closing.received).toHaveLength(0);
  });

  it("still delivers to the rest of the room when one socket throws", async () => {
    const broken = {
      readyState: 1,
      send() {
        throw new Error("EPIPE");
      },
    };
    const healthy = new FakeSocket();
    await registry.join("org:abc", broken);
    await registry.join("org:abc", healthy);

    await broadcaster.broadcast("org:abc", { type: "x" });

    expect(healthy.events).toHaveLength(1);
  });

  it("tolerates leaving a room that was never joined", async () => {
    await expect(registry.leave("nope", new FakeSocket())).resolves.toBeUndefined();
  });

  it("delivers across replicas sharing one Redis", async () => {
    // Two registries model two API replicas. A broadcast from either must
    // reach sockets held by both -- this is what the Durable Object gave for
    // free and what Redis pub/sub has to reproduce.
    const replicaA = new RoomRegistry(pubsub);
    const replicaB = new RoomRegistry(pubsub);
    const socketA = new FakeSocket();
    const socketB = new FakeSocket();

    await replicaA.join("org:abc", socketA);
    await replicaB.join("org:abc", socketB);

    await broadcaster.broadcast("org:abc", { type: "fan-out" });

    expect(socketA.events).toEqual([{ type: "fan-out" }]);
    expect(socketB.events).toEqual([{ type: "fan-out" }]);
  });
});
