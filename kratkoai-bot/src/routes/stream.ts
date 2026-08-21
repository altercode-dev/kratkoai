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

// WebSocket upgrade endpoint.
//
// Only serves the upgrade on platforms where a route can return a 101 —
// Cloudflare, via the Durable Object. On Node the HTTP server handles the
// upgrade before routing reaches here, so this stays unavailable rather than
// pretending to work.
stream.get("/ws", async (c) => {
  const upgrade = c.get("services").realtimeUpgrade;
  if (!upgrade) {
    return c.json({ error: "WebSocket not available" }, 503);
  }

  const auth = c.get("auth");
  return upgrade.connect(`org:${auth.orgId}`, c.req.raw);
});

export default stream;
