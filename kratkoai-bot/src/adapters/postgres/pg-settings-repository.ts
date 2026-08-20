import type { SettingsRepository, OrganizationRepository } from "../../ports";
import type { SqlClient } from "./client";

export class PgSettingsRepository implements SettingsRepository {
  constructor(
    private sql: SqlClient,
    private organizations: OrganizationRepository,
  ) {}

  async get(orgId: string): Promise<Record<string, unknown> | null> {
    const { rows } = await this.sql.query(
      "SELECT settings FROM organization_settings WHERE org_id = $1",
      [orgId],
    );

    if (rows.length === 0) return null;

    // jsonb comes back already parsed from pg and PGlite alike; the string
    // branch covers drivers configured without a json type parser.
    const raw = rows[0].settings;
    if (typeof raw === "string") return JSON.parse(raw);
    return (raw ?? null) as Record<string, unknown> | null;
  }

  async upsert(orgId: string, settings: Record<string, unknown>): Promise<void> {
    // This is the write that fails loudly today: settings has no cache
    // fallback, so the missing organisation row surfaced as the P0
    // "settings do not save" bug. Establishing the parent row fixes it.
    await this.organizations.ensure(orgId);

    await this.sql.query(
      `INSERT INTO organization_settings (org_id, settings, updated_at)
       VALUES ($1, $2::jsonb, now())
       ON CONFLICT (org_id) DO UPDATE SET
         settings   = EXCLUDED.settings,
         updated_at = now()`,
      [orgId, JSON.stringify(settings)],
    );
  }
}
