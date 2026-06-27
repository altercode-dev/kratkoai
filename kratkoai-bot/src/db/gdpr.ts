export interface GdprExportData {
  exportedAt: string;
  orgId: string;
  chats: GdprChatExport[];
  messages: GdprMessageExport[];
  settings: Record<string, unknown> | null;
  knowledgeBase: { content: string; updatedAt: number } | null;
  bot: { botUsername: string; connectedAt: number } | null;
}

export interface GdprChatExport {
  id: string;
  chatId: number;
  senderName: string;
  senderUsername: string;
  status: string;
  priority: string;
  category: string;
  slaMinutes: number;
  createdAt: number;
  updatedAt: number;
}

export interface GdprMessageExport {
  id: number;
  chatId: string;
  role: string;
  text: string;
  aiSuggestion: string | null;
  aiConfidence: number | null;
  createdAt: number;
}

export interface GdprDeletionSummary {
  messagesDeleted: number;
  chatsDeleted: number;
  knowledgeBaseDeleted: boolean;
  botTokenDeleted: boolean;
  settingsDeleted: boolean;
  kvEntriesDeleted: number;
}

export class GDPRDB {
  constructor(private db: D1Database) {}

  async exportChats(orgId: string): Promise<GdprChatExport[]> {
    const { results } = await this.db.prepare(
      "SELECT id, chat_id, sender_name, sender_username, status, priority, category, sla_minutes, created_at, updated_at FROM chats WHERE org_id = ?"
    ).bind(orgId).all();

    return results.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: String(r.id),
        chatId: Number(r.chat_id),
        senderName: String(r.sender_name ?? ""),
        senderUsername: String(r.sender_username ?? ""),
        status: String(r.status ?? ""),
        priority: String(r.priority ?? ""),
        category: String(r.category ?? ""),
        slaMinutes: Number(r.sla_minutes ?? 0),
        createdAt: Number(r.created_at) * 1000,
        updatedAt: Number(r.updated_at) * 1000,
      };
    });
  }

  async exportMessages(orgId: string): Promise<GdprMessageExport[]> {
    const { results } = await this.db.prepare(`
      SELECT m.id, m.chat_id, m.role, m.text, m.ai_suggestion, m.ai_confidence, m.created_at
      FROM messages m
      JOIN chats c ON c.id = m.chat_id
      WHERE c.org_id = ?
      ORDER BY m.created_at ASC
    `).bind(orgId).all();

    return results.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        id: Number(r.id),
        chatId: String(r.chat_id),
        role: String(r.role ?? ""),
        text: String(r.text ?? ""),
        aiSuggestion: typeof r.ai_suggestion === "string" ? r.ai_suggestion : null,
        aiConfidence: typeof r.ai_confidence === "number" ? r.ai_confidence : null,
        createdAt: Number(r.created_at) * 1000,
      };
    });
  }

  async exportSettings(orgId: string): Promise<Record<string, unknown> | null> {
    const row = await this.db.prepare(
      "SELECT settings FROM organization_settings WHERE org_id = ?"
    ).bind(orgId).first();

    if (!row) return null;
    const r = row as Record<string, unknown>;
    return typeof r.settings === "string" ? JSON.parse(r.settings) : r.settings as Record<string, unknown>;
  }

  async exportKnowledgeBase(orgId: string): Promise<{ content: string; updatedAt: number } | null> {
    const row = await this.db.prepare(
      "SELECT content, updated_at FROM knowledge_base WHERE org_id = ?"
    ).bind(orgId).first();

    if (!row) return null;
    const r = row as Record<string, unknown>;
    return {
      content: String(r.content ?? ""),
      updatedAt: Number(r.updated_at) * 1000,
    };
  }

  async exportBotInfo(orgId: string): Promise<{ botUsername: string; connectedAt: number } | null> {
    const row = await this.db.prepare(
      "SELECT bot_username, connected_at FROM bot_tokens WHERE org_id = ?"
    ).bind(orgId).first();

    if (!row) return null;
    const r = row as Record<string, unknown>;
    return {
      botUsername: String(r.bot_username ?? ""),
      connectedAt: Number(r.connected_at) * 1000,
    };
  }

  async deleteMessages(orgId: string): Promise<number> {
    const result = await this.db.prepare(`
      DELETE FROM messages WHERE chat_id IN (
        SELECT id FROM chats WHERE org_id = ?
      )
    `).bind(orgId).run();
    return result.meta.changes;
  }

  async deleteChats(orgId: string): Promise<number> {
    const result = await this.db.prepare(
      "DELETE FROM chats WHERE org_id = ?"
    ).bind(orgId).run();
    return result.meta.changes;
  }

  async deleteKnowledgeBase(orgId: string): Promise<boolean> {
    const result = await this.db.prepare(
      "DELETE FROM knowledge_base WHERE org_id = ?"
    ).bind(orgId).run();
    return result.meta.changes > 0;
  }

  async deleteBotToken(orgId: string): Promise<boolean> {
    const result = await this.db.prepare(
      "DELETE FROM bot_tokens WHERE org_id = ?"
    ).bind(orgId).run();
    return result.meta.changes > 0;
  }

  async deleteSettings(orgId: string): Promise<boolean> {
    const result = await this.db.prepare(
      "DELETE FROM organization_settings WHERE org_id = ?"
    ).bind(orgId).run();
    return result.meta.changes > 0;
  }

  async getStaleChats(retentionDays: number, statuses: string[]): Promise<string[]> {
    const cutoff = Math.floor(Date.now() / 1000) - retentionDays * 86400;
    const placeholders = statuses.map(() => "?").join(",");
    const { results } = await this.db.prepare(
      `SELECT id FROM chats WHERE status IN (${placeholders}) AND updated_at < ?`
    ).bind(...statuses, cutoff).all();

    return results.map((row) => String((row as Record<string, unknown>).id));
  }

  async deleteMessagesByChatIds(chatIds: string[]): Promise<number> {
    if (chatIds.length === 0) return 0;
    let total = 0;
    for (const chatId of chatIds) {
      const result = await this.db.prepare(
        "DELETE FROM messages WHERE chat_id = ?"
      ).bind(chatId).run();
      total += result.meta.changes;
    }
    return total;
  }

  async deleteChatsByIds(chatIds: string[]): Promise<number> {
    if (chatIds.length === 0) return 0;
    let total = 0;
    for (const chatId of chatIds) {
      const result = await this.db.prepare(
        "DELETE FROM chats WHERE id = ?"
      ).bind(chatId).run();
      total += result.meta.changes;
    }
    return total;
  }
}
