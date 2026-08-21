import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { streamAIResponse } from "../services/streaming";

const stream = new Hono<AppEnv>();

/**
 * Change marker the dashboard polls.
 *
 * Derived from MAX(updated_at) over the organisation's chats rather than a
 * separate counter, so it cannot drift out of step with the data. This is
 * also the reconciliation path that makes best-effort realtime delivery
 * acceptable — a dropped broadcast costs latency, not correctness.
 */
stream.get("/", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").chats;

  const lastUpdate = repo ? await repo.getLastUpdate(auth.orgId) : 0;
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
