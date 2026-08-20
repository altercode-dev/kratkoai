import { Hono } from "hono";
import { AppEnv } from "../types/hono";

const settings = new Hono<AppEnv>();

const DEFAULT_SETTINGS = {
  theme: "dark",
  language: "en",
  notifications_enabled: true,
  auto_assign: false,
  ai_auto_reply: true,
  ai_confidence_threshold: 70,
  sla_p1_minutes: 60,
  sla_p2_minutes: 240,
  sla_p3_minutes: 1440,
};

settings.get("/", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").settings;

  if (!repo) return c.json(DEFAULT_SETTINGS);

  try {
    const stored = await repo.get(auth.orgId);
    if (stored) return c.json({ ...DEFAULT_SETTINGS, ...stored });
    return c.json(DEFAULT_SETTINGS);
  } catch (error) {
    c.get("logger").error("Failed to load settings", {
      error: String(error),
      orgId: auth.orgId,
    });
    return c.json(DEFAULT_SETTINGS);
  }
});

settings.post("/", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").settings;

  if (!repo) return c.json({ error: "Failed to save settings" }, 500);

  try {
    const body = await c.req.json();

    // Only keys we know about are persisted; anything else is dropped.
    const filtered: Record<string, unknown> = {};
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (key in body) filtered[key] = body[key];
    }

    const stored = await repo.get(auth.orgId);
    const updated = { ...DEFAULT_SETTINGS, ...(stored ?? {}), ...filtered };

    await repo.upsert(auth.orgId, updated);

    return c.json(updated);
  } catch (error) {
    // This is the one write path with no cache fallback, which is why the
    // foreign key failure in docs/MIGRATION_FINDINGS.md surfaces here as the
    // open P0 "settings do not save" rather than failing silently.
    c.get("logger").error("Failed to save settings", {
      error: String(error),
      orgId: auth.orgId,
    });
    return c.json({ error: "Failed to save settings" }, 500);
  }
});

export default settings;
