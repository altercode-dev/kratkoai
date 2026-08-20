import type { BotRepository, OrganizationRepository } from "../../ports";
import type { SqlClient } from "./client";

export class PgBotRepository implements BotRepository {
  constructor(
    private sql: SqlClient,
    private organizations: OrganizationRepository,
  ) {}

  async getBotToken(orgId: string): Promise<string | null> {
    const { rows } = await this.sql.query(
      "SELECT bot_token FROM bot_tokens WHERE org_id = $1",
      [orgId],
    );
    return rows.length > 0 ? String(rows[0].bot_token) : null;
  }

  async getOrgByToken(botToken: string): Promise<string | null> {
    const { rows } = await this.sql.query(
      "SELECT org_id FROM bot_tokens WHERE bot_token = $1",
      [botToken],
    );
    return rows.length > 0 ? String(rows[0].org_id) : null;
  }

  async save(orgId: string, botToken: string, botUsername: string): Promise<void> {
    await this.organizations.ensure(orgId);

    // bot_token is UNIQUE across organisations, so a token already held by a
    // different org must not be silently stolen. Callers check ownership
    // first; this conflict target keeps the constraint honest regardless.
    await this.sql.query(
      `INSERT INTO bot_tokens (org_id, bot_token, bot_username, connected_at)
       VALUES ($1, $2, $3, now())
       ON CONFLICT (org_id) DO UPDATE SET
         bot_token    = EXCLUDED.bot_token,
         bot_username = EXCLUDED.bot_username,
         connected_at = now()`,
      [orgId, botToken, botUsername],
    );
  }

  async delete(orgId: string): Promise<void> {
    await this.sql.query("DELETE FROM bot_tokens WHERE org_id = $1", [orgId]);
  }
}
