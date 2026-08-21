import { Chat, ChatMessage, TicketPriority, TicketStatus } from "../../types/env";
import { SLA_MAP } from "../../utils/helpers";
import type {
  ChatRepository,
  ChatFilters,
  ChatStats,
  NewChat,
  NewMessage,
  OrganizationRepository,
} from "../../ports";

const isTicketPriority = (v: string): v is TicketPriority =>
  v === "P1" || v === "P2" || v === "P3";

function parseChatRow(r: Record<string, unknown>, messages: ChatMessage[]): Chat {
  return {
    id: String(r.id),
    chatId: Number(r.chat_id),
    orgId: String(r.org_id),
    senderName: String(r.sender_name ?? "Unknown"),
    senderUsername: String(r.sender_username ?? ""),
    status: (typeof r.status === "string" ? r.status : "new") as TicketStatus,
    priority: isTicketPriority(String(r.priority)) ? String(r.priority) as TicketPriority : "P2",
    category: String(r.category ?? "Other"),
    messages,
    createdAt: Number(r.created_at) * 1000,
    updatedAt: Number(r.updated_at) * 1000,
    slaMinutes: Number(r.sla_minutes ?? 120),
    version: typeof r.version === "number" ? r.version : undefined,
  };
}

function parseMessageRow(r: Record<string, unknown>): ChatMessage {
  return {
    role: (typeof r.role === "string" ? r.role : "user") as "user" | "manager",
    text: String(r.text ?? ""),
    aiSuggestion: typeof r.ai_suggestion === "string" ? r.ai_suggestion : undefined,
    aiConfidence: typeof r.ai_confidence === "number" ? r.ai_confidence : undefined,
    timestamp: Number(r.created_at) * 1000,
  };
}

export class D1ChatRepository implements ChatRepository {
  constructor(
    private db: D1Database,
    private organizations: OrganizationRepository,
  ) {}

  async getChats(orgId: string, filters?: ChatFilters): Promise<Chat[]> {
    let query = "SELECT * FROM chats WHERE org_id = ?";
    const params: unknown[] = [orgId];

    if (filters?.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.since) {
      // The port speaks milliseconds; this schema stores unix seconds.
      query += " AND updated_at > ?";
      params.push(Math.floor(filters.since / 1000));
    }
    if (filters?.chatId) {
      query += " AND chat_id = ?";
      params.push(Number.parseInt(filters.chatId, 10));
    }

    query += " ORDER BY updated_at DESC LIMIT ?";
    params.push(filters?.limit ?? 50);

    const { results } = await this.db.prepare(query).bind(...params).all();

    if (results.length === 0) return [];

    const chatIds = results.map((row) => String((row as Record<string, unknown>).id));
    const messagesByChatId = await this.getMessagesBulk(chatIds);

    return results.map((row) => {
      const r = row as Record<string, unknown>;
      const chatId = String(r.id);
      return parseChatRow(r, messagesByChatId.get(chatId) ?? []);
    });
  }

  async getChat(orgId: string, chatId: string): Promise<Chat | null> {
    const row = await this.db.prepare(
      "SELECT * FROM chats WHERE id = ? AND org_id = ?"
    ).bind(chatId, orgId).first();

    if (!row) return null;

    const r = row as Record<string, unknown>;
    const messages = await this.getMessages(chatId);
    return parseChatRow(r, messages);
  }

  async createChat(data: NewChat): Promise<void> {
    // Without the parent row every write here fails its foreign key check —
    // see docs/MIGRATION_FINDINGS.md finding 1.
    await this.organizations.ensure(data.orgId);

    const priority = data.priority ?? "P2";
    const slaMinutes = SLA_MAP[priority] ?? 120;

    await this.db.prepare(`
      INSERT INTO chats (id, chat_id, org_id, sender_name, sender_username, priority, category, sla_minutes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      data.id, data.chatId, data.orgId, data.senderName,
      data.senderUsername ?? "", priority, data.category ?? "Other",
      slaMinutes
    ).run();
  }

  async addMessage(chatId: string, message: NewMessage): Promise<void> {
    await this.db.prepare(`
      INSERT INTO messages (chat_id, role, text, ai_suggestion, ai_confidence)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      chatId, message.role, message.text,
      message.aiSuggestion ?? null,
      message.aiConfidence ?? null
    ).run();

    await this.db.prepare(
      "UPDATE chats SET updated_at = unixepoch() WHERE id = ?"
    ).bind(chatId).run();
  }

  async updateStatus(chatId: string, orgId: string, status: string): Promise<boolean> {
    const result = await this.db.prepare(
      "UPDATE chats SET status = ?, updated_at = unixepoch() WHERE id = ? AND org_id = ?"
    ).bind(status, chatId, orgId).run();
    return result.meta.changes > 0;
  }

  async upsertChat(chat: Chat): Promise<void> {
    await this.organizations.ensure(chat.orgId);

    const existing = await this.db.prepare(
      "SELECT id FROM chats WHERE id = ? AND org_id = ?"
    ).bind(chat.id, chat.orgId).first();

    if (existing) {
      await this.db.prepare(`
        UPDATE chats SET sender_name = ?, sender_username = ?, status = ?, priority = ?,
          category = ?, updated_at = unixepoch(), sla_minutes = ?, version = version + 1
        WHERE id = ? AND org_id = ?
      `).bind(
        chat.senderName, chat.senderUsername, chat.status, chat.priority,
        chat.category, chat.slaMinutes, chat.id, chat.orgId
      ).run();
    } else {
      await this.db.prepare(`
        INSERT INTO chats (id, chat_id, org_id, sender_name, sender_username, status, priority, category, sla_minutes, version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
      `).bind(
        chat.id, chat.chatId, chat.orgId, chat.senderName, chat.senderUsername,
        chat.status, chat.priority, chat.category, chat.slaMinutes
      ).run();
    }

    if (chat.messages.length === 0) return;

    const stmts = chat.messages.map((msg) =>
      this.db.prepare(`
        INSERT OR IGNORE INTO messages (chat_id, role, text, ai_suggestion, ai_confidence, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).bind(
        chat.id, msg.role, msg.text,
        msg.aiSuggestion ?? null, msg.aiConfidence ?? null,
        Math.floor(msg.timestamp / 1000)
      )
    );
    await this.db.batch(stmts);
  }

  async getStats(orgId: string): Promise<ChatStats> {
    const total = await this.db.prepare(
      "SELECT COUNT(*) as count FROM chats WHERE org_id = ?"
    ).bind(orgId).first<{ count: number }>();

    const byStatus = await this.db.prepare(
      "SELECT status, COUNT(*) as count FROM chats WHERE org_id = ? GROUP BY status"
    ).bind(orgId).all();

    const byCategory = await this.db.prepare(
      "SELECT category, COUNT(*) as count FROM chats WHERE org_id = ? GROUP BY category"
    ).bind(orgId).all();

    const today = await this.db.prepare(
      "SELECT COUNT(*) as count FROM chats WHERE org_id = ? AND created_at > unixepoch() - 86400"
    ).bind(orgId).first<{ count: number }>();

    const statusMap: Record<string, number> = {};
    for (const row of byStatus.results) {
      const r = row as Record<string, unknown>;
      statusMap[String(r.status)] = Number(r.count);
    }

    const categoryMap: Record<string, number> = {};
    for (const row of byCategory.results) {
      const r = row as Record<string, unknown>;
      categoryMap[String(r.category)] = Number(r.count);
    }

    return {
      total: total?.count ?? 0,
      today: today?.count ?? 0,
      byStatus: statusMap,
      byCategory: categoryMap,
    };
  }

  async search(orgId: string, query: string): Promise<Chat[]> {
    const { results } = await this.db.prepare(`
      SELECT c.* FROM chats c
      JOIN messages m ON m.chat_id = c.id
      WHERE c.org_id = ? AND (
        c.sender_name LIKE ? OR
        m.text LIKE ? OR
        m.ai_suggestion LIKE ?
      )
      GROUP BY c.id
      ORDER BY c.updated_at DESC
      LIMIT 50
    `).bind(orgId, `%${query}%`, `%${query}%`, `%${query}%`).all();

    if (results.length === 0) return [];

    const chatIds = results.map((row) => String((row as Record<string, unknown>).id));
    const messagesByChatId = await this.getMessagesBulk(chatIds);

    return results.map((row) => {
      const r = row as Record<string, unknown>;
      const chatId = String(r.id);
      return parseChatRow(r, messagesByChatId.get(chatId) ?? []);
    });
  }

  async getLastUpdate(orgId: string): Promise<number> {
    const row = await this.db.prepare(
      "SELECT MAX(updated_at) as last_update FROM chats WHERE org_id = ?"
    ).bind(orgId).first<{ last_update: number | null }>();

    return row?.last_update ? row.last_update * 1000 : 0;
  }

  async listOrgIdsByStatus(statuses: string[]): Promise<string[]> {
    if (statuses.length === 0) return [];

    const placeholders = statuses.map(() => "?").join(",");
    const { results } = await this.db.prepare(
      `SELECT DISTINCT org_id FROM chats WHERE status IN (${placeholders})`
    ).bind(...statuses).all();

    return results.map((row) => String((row as Record<string, unknown>).org_id));
  }

  private async getMessages(chatId: string): Promise<ChatMessage[]> {
    const { results } = await this.db.prepare(
      "SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at ASC"
    ).bind(chatId).all();

    return results.map((row) => parseMessageRow(row as Record<string, unknown>));
  }

  private async getMessagesBulk(chatIds: string[]): Promise<Map<string, ChatMessage[]>> {
    if (chatIds.length === 0) return new Map();

    const placeholders = chatIds.map(() => "?").join(",");
    const { results } = await this.db.prepare(
      `SELECT * FROM messages WHERE chat_id IN (${placeholders}) ORDER BY created_at ASC`
    ).bind(...chatIds).all();

    const map = new Map<string, ChatMessage[]>();
    for (const chatId of chatIds) {
      map.set(chatId, []);
    }
    for (const row of results) {
      const r = row as Record<string, unknown>;
      const chatId = String(r.chat_id);
      const list = map.get(chatId);
      if (list) {
        list.push(parseMessageRow(r));
      }
    }
    return map;
  }
}
