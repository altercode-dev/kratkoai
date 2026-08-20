import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { getLastUpdate } from "../services/chats";
import { streamAIResponse } from "../services/streaming";

const stream = new Hono<AppEnv>();

stream.get("/", async (c) => {
  const auth = c.get("auth");
  const lastUpdate = await getLastUpdate(c.get("services").cache, auth.orgId);
  return c.json({ lastUpdate });
});

stream.post("/ai", streamAIResponse);

// WebSocket upgrade endpoint
stream.get("/ws", async (c) => {
  const realtime = c.get("services").realtime;
  if (!realtime) {
    return c.json({ error: "WebSocket not available" }, 503);
  }

  const auth = c.get("auth");
  return realtime.connect(`org:${auth.orgId}`, c.req.raw);
});

export default stream;
