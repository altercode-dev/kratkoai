import type { SettingsRepository } from "../../ports";

/**
 * D1 implementation of the settings port.
 *
 * The stored `updated_at` is unix MILLISECONDS here, while every other table
 * in the schema stores unix SECONDS via `unixepoch()`. That inconsistency is
 * preserved for now so this phase changes no behaviour; the PostgreSQL port
 * normalises it.
 */
export class D1SettingsRepository implements SettingsRepository {
  constructor(private db: D1Database) {}

  async get(orgId: string): Promise<Record<string, unknown> | null> {
    const row = await this.db.prepare(
      "SELECT settings FROM organization_settings WHERE org_id = ?"
    ).bind(orgId).first();

    if (!row) return null;

    const raw = (row as Record<string, unknown>).settings;
    if (typeof raw === "string") return JSON.parse(raw);
    return (raw ?? null) as Record<string, unknown> | null;
  }

  async upsert(orgId: string, settings: Record<string, unknown>): Promise<void> {
    const json = JSON.stringify(settings);
    const now = Date.now();

    await this.db.prepare(
      `INSERT INTO organization_settings (org_id, settings, updated_at)
       VALUES (?, ?, ?)
       ON CONFLICT(org_id) DO UPDATE SET settings = ?, updated_at = ?`
    ).bind(orgId, json, now, json, now).run();
  }
}
