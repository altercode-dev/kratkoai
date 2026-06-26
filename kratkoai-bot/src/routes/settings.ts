import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";

const settings = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

// Default settings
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

// Get settings for organization
settings.get("/", async (c) => {
  const auth = c.get("auth");
  
  try {
    const row = await c.env.DB.prepare(
      "SELECT settings FROM organization_settings WHERE org_id = ?"
    ).bind(auth.orgId).first();

    if (row) {
      return c.json({
        ...DEFAULT_SETTINGS,
        ...(typeof row.settings === "string" ? JSON.parse(row.settings) : row.settings),
      });
    }

    return c.json(DEFAULT_SETTINGS);
  } catch (error) {
    console.error("[settings] Failed to load:", error);
    return c.json(DEFAULT_SETTINGS);
  }
});

// Update settings for organization
settings.post("/", async (c) => {
  const auth = c.get("auth");
  
  try {
    const body = await c.req.json();
    
    // Validate settings keys
    const allowedKeys = Object.keys(DEFAULT_SETTINGS);
    const filtered: Record<string, unknown> = {};
    
    for (const key of allowedKeys) {
      if (key in body) {
        filtered[key] = body[key];
      }
    }

    // Merge with existing
    const existing = await c.env.DB.prepare(
      "SELECT settings FROM organization_settings WHERE org_id = ?"
    ).bind(auth.orgId).first();

    const currentSettings = existing
      ? { ...DEFAULT_SETTINGS, ...(typeof existing.settings === "string" ? JSON.parse(existing.settings) : existing.settings) }
      : { ...DEFAULT_SETTINGS };

    const updated = { ...currentSettings, ...filtered };
    const settingsJson = JSON.stringify(updated);

    // Upsert
    await c.env.DB.prepare(
      `INSERT INTO organization_settings (org_id, settings, updated_at) 
       VALUES (?, ?, ?)
       ON CONFLICT(org_id) DO UPDATE SET settings = ?, updated_at = ?`
    ).bind(
      auth.orgId,
      settingsJson,
      Date.now(),
      settingsJson,
      Date.now()
    ).run();

    return c.json(updated);
  } catch (error) {
    console.error("[settings] Failed to save:", error);
    return c.json({ error: "Failed to save settings" }, 500);
  }
});

export default settings;
