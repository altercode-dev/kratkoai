import type { BotRepository, OrganizationRepository } from "../../ports";

export interface BotTokenRow {
  org_id: string;
  bot_token: string;
  bot_username: string;
  connected_at: number;
}

export class D1BotRepository implements BotRepository {
  constructor(
    private db: D1Database,
    private organizations: OrganizationRepository,
  ) {}

  async getBotToken(orgId: string): Promise<string | null> {
    const row = await this.db.prepare(
      "SELECT bot_token FROM bot_tokens WHERE org_id = ?"
    ).bind(orgId).first<BotTokenRow>();
    return row?.bot_token ?? null;
  }

  async getOrgByToken(botToken: string): Promise<string | null> {
    const row = await this.db.prepare(
      "SELECT org_id FROM bot_tokens WHERE bot_token = ?"
    ).bind(botToken).first<BotTokenRow>();
    return row?.org_id ?? null;
  }

  async save(orgId: string, botToken: string, botUsername: string): Promise<void> {
    await this.organizations.ensure(orgId);

    await this.db.prepare(`
      INSERT OR REPLACE INTO bot_tokens (org_id, bot_token, bot_username, connected_at)
      VALUES (?, ?, ?, unixepoch())
    `).bind(orgId, botToken, botUsername).run();
  }

  async delete(orgId: string): Promise<void> {
    await this.db.prepare(
      "DELETE FROM bot_tokens WHERE org_id = ?"
    ).bind(orgId).run();
  }
}
