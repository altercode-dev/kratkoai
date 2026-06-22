import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { getLastUpdate } from "../services/chats";
import { streamAIResponse } from "../services/streaming";

const stream = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

stream.get("/", async (c) => {
  const auth = c.get("auth");
  const lastUpdate = await getLastUpdate(c.env, auth.orgId);
  return c.json({ lastUpdate });
});

stream.post("/ai", streamAIResponse);

// WebSocket upgrade endpoint
stream.get("/ws", async (c) => {
  if (!c.env.CHAT_ROOM) {
    return c.json({ error: "WebSocket not available" }, 503);
  }

  const auth = c.get("auth");
  const roomId = `org:${auth.orgId}`;
  const durableId = c.env.CHAT_ROOM.idFromName(roomId);
  const stub = c.env.CHAT_ROOM.get(durableId);
  return stub.fetch(c.req.raw);
});

export default stream;
