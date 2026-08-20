import type {
  GdprRepository,
  GdprChatExport,
  GdprMessageExport,
} from "../../ports";
import { SqlClient, toNumber, toEpochMillis } from "./client";

export class PgGdprRepository implements GdprRepository {
  constructor(private sql: SqlClient) {}

  async exportChats(orgId: string): Promise<GdprChatExport[]> {
    const { rows } = await this.sql.query(
      `SELECT id, chat_id, sender_name, sender_username, status, priority,
              category, sla_minutes, created_at, updated_at
         FROM chats WHERE org_id = $1 ORDER BY created_at ASC`,
      [orgId],
    );

    return rows.map((r) => ({
      id: String(r.id),
      chatId: toNumber(r.chat_id),
      senderName: String(r.sender_name ?? ""),
      senderUsername: String(r.sender_username ?? ""),
      status: String(r.status ?? ""),
      priority: String(r.priority ?? ""),
      category: String(r.category ?? ""),
      slaMinutes: toNumber(r.sla_minutes),
      createdAt: toEpochMillis(r.created_at),
      updatedAt: toEpochMillis(r.updated_at),
    }));
  }

  async exportMessages(orgId: string): Promise<GdprMessageExport[]> {
    const { rows } = await this.sql.query(
      `SELECT m.id, m.chat_id, m.role, m.text, m.ai_suggestion, m.ai_confidence, m.created_at
         FROM messages m
         JOIN chats c ON c.id = m.chat_id
        WHERE c.org_id = $1
        ORDER BY m.created_at ASC, m.id ASC`,
      [orgId],
    );

    return rows.map((r) => ({
      id: toNumber(r.id),
      chatId: String(r.chat_id),
      role: String(r.role ?? ""),
      text: String(r.text ?? ""),
      aiSuggestion: typeof r.ai_suggestion === "string" ? r.ai_suggestion : null,
      aiConfidence: r.ai_confidence === null || r.ai_confidence === undefined
        ? null
        : toNumber(r.ai_confidence),
      createdAt: toEpochMillis(r.created_at),
    }));
  }

  async exportSettings(orgId: string): Promise<Record<string, unknown> | null> {
    const { rows } = await this.sql.query(
      "SELECT settings FROM organization_settings WHERE org_id = $1",
      [orgId],
    );
    if (rows.length === 0) return null;

    const raw = rows[0].settings;
    if (typeof raw === "string") return JSON.parse(raw);
    return (raw ?? null) as Record<string, unknown> | null;
  }

  async exportKnowledgeBase(orgId: string): Promise<{ content: string; updatedAt: number } | null> {
    const { rows } = await this.sql.query(
      "SELECT content, updated_at FROM knowledge_base WHERE org_id = $1",
      [orgId],
    );
    if (rows.length === 0) return null;

    return {
      content: String(rows[0].content ?? ""),
      updatedAt: toEpochMillis(rows[0].updated_at),
    };
  }

  async exportBotInfo(orgId: string): Promise<{ botUsername: string; connectedAt: number } | null> {
    const { rows } = await this.sql.query(
      "SELECT bot_username, connected_at FROM bot_tokens WHERE org_id = $1",
      [orgId],
    );
    if (rows.length === 0) return null;

    return {
      botUsername: String(rows[0].bot_username ?? ""),
      connectedAt: toEpochMillis(rows[0].connected_at),
    };
  }

  async deleteMessages(orgId: string): Promise<number> {
    const { rowCount } = await this.sql.query(
      `DELETE FROM messages
        WHERE chat_id IN (SELECT id FROM chats WHERE org_id = $1)`,
      [orgId],
    );
    return rowCount;
  }

  async deleteChats(orgId: string): Promise<number> {
    const { rowCount } = await this.sql.query("DELETE FROM chats WHERE org_id = $1", [orgId]);
    return rowCount;
  }

  async deleteKnowledgeBase(orgId: string): Promise<boolean> {
    const { rowCount } = await this.sql.query(
      "DELETE FROM knowledge_base WHERE org_id = $1",
      [orgId],
    );
    return rowCount > 0;
  }

  async deleteBotToken(orgId: string): Promise<boolean> {
    const { rowCount } = await this.sql.query("DELETE FROM bot_tokens WHERE org_id = $1", [orgId]);
    return rowCount > 0;
  }

  async deleteSettings(orgId: string): Promise<boolean> {
    const { rowCount } = await this.sql.query(
      "DELETE FROM organization_settings WHERE org_id = $1",
      [orgId],
    );
    return rowCount > 0;
  }

  async getStaleChats(orgId: string, retentionDays: number, statuses: string[]): Promise<string[]> {
    if (statuses.length === 0) return [];

    const { rows } = await this.sql.query(
      `SELECT id FROM chats
        WHERE org_id = $1
          AND status = ANY($2)
          AND updated_at < now() - ($3 || ' days')::interval`,
      [orgId, statuses, String(retentionDays)],
    );

    return rows.map((row) => String(row.id));
  }

  async deleteMessagesByChatIds(chatIds: string[]): Promise<number> {
    if (chatIds.length === 0) return 0;

    const { rowCount } = await this.sql.query(
      "DELETE FROM messages WHERE chat_id = ANY($1)",
      [chatIds],
    );
    return rowCount;
  }

  async deleteChatsByIds(chatIds: string[]): Promise<number> {
    if (chatIds.length === 0) return 0;

    const { rowCount } = await this.sql.query("DELETE FROM chats WHERE id = ANY($1)", [chatIds]);
    return rowCount;
  }
}
