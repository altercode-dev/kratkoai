import { Chat, ChatMessage, TicketPriority, TicketStatus, Env } from "../types/env";
import { SLA_MAP } from "../utils/helpers";

const isTicketPriority = (v: string): v is TicketPriority =>
  v === "P1" || v === "P2" || v === "P3";

export class ChatDB {
  constructor(private db: D1Database) {}

  async getChats(orgId: string, filters?: {
    status?: string;
    limit?: number;
    since?: number;
    chatId?: string;
  }): Promise<Chat[]> {
    let query = "SELECT * FROM chats WHERE org_id = ?";
    const params: unknown[] = [orgId];

    if (filters?.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }
    if (filters?.since) {
      query += " AND updated_at > ?";
      params.push(filters.since);
    }
    if (filters?.chatId) {
      query += " AND chat_id = ?";
      params.push(Number.parseInt(filters.chatId, 10));
    }

    query += " ORDER BY updated_at DESC LIMIT ?";
    params.push(filters?.limit ?? 50);

    const { results } = await this.db.prepare(query).bind(...params).all();

    const chats: Chat[] = [];
    for (const row of results) {
      const r = row as Record<string, unknown>;
      const chatId = String(r.id);
      const messages = await this.getMessages(chatId);
      chats.push({
        id: chatId,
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
      });
    }
    return chats;
  }

  async getChat(orgId: string, chatId: string): Promise<Chat | null> {
    const row = await this.db.prepare(
      "SELECT * FROM chats WHERE id = ? AND org_id = ?"
    ).bind(chatId, orgId).first();

    if (!row) return null;

    const r = row as Record<string, unknown>;
    const messages = await this.getMessages(chatId);
    return {
      id: chatId,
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
    };
  }

  async createChat(data: {
    id: string;
    chatId: number;
    orgId: string;
    senderName: string;
    senderUsername?: string;
    priority?: string;
    category?: string;
  }): Promise<void> {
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

  async addMessage(chatId: string, message: {
    role: "user" | "manager" | "system";
    text: string;
    aiSuggestion?: string;
    aiConfidence?: number;
  }): Promise<void> {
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
    const existing = await this.db.prepare(
      "SELECT id FROM chats WHERE id = ? AND org_id = ?"
    ).bind(chat.id, chat.orgId).first();

    if (existing) {
      await this.db.prepare(`
        UPDATE chats SET sender_name = ?, sender_username = ?, status = ?, priority = ?,
          category = ?, updated_at = unixepoch(), sla_minutes = ?
        WHERE id = ? AND org_id = ?
      `).bind(
        chat.senderName, chat.senderUsername, chat.status, chat.priority,
        chat.category, chat.slaMinutes, chat.id, chat.orgId
      ).run();
    } else {
      await this.db.prepare(`
        INSERT INTO chats (id, chat_id, org_id, sender_name, sender_username, status, priority, category, sla_minutes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        chat.id, chat.chatId, chat.orgId, chat.senderName, chat.senderUsername,
        chat.status, chat.priority, chat.category, chat.slaMinutes
      ).run();
    }

    // Upsert messages
    for (const msg of chat.messages) {
      const existingMsg = await this.db.prepare(
        "SELECT id FROM messages WHERE chat_id = ? AND created_at = ? AND role = ?"
      ).bind(chat.id, Math.floor(msg.timestamp / 1000), msg.role).first();

      if (!existingMsg) {
        await this.db.prepare(`
          INSERT INTO messages (chat_id, role, text, ai_suggestion, ai_confidence, created_at)
          VALUES (?, ?, ?, ?, ?, ?)
        `).bind(
          chat.id, msg.role, msg.text,
          msg.aiSuggestion ?? null, msg.aiConfidence ?? null,
          Math.floor(msg.timestamp / 1000)
        ).run();
      }
    }
  }

  async getStats(orgId: string): Promise<{
    total: number;
    today: number;
    byStatus: Record<string, number>;
    byCategory: Record<string, number>;
  }> {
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

    const chats: Chat[] = [];
    for (const row of results) {
      const r = row as Record<string, unknown>;
      const chatId = String(r.id);
      const messages = await this.getMessages(chatId);
      chats.push({
        id: chatId,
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
      });
    }
    return chats;
  }

  private async getMessages(chatId: string): Promise<ChatMessage[]> {
    const { results } = await this.db.prepare(
      "SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at ASC"
    ).bind(chatId).all();

    return results.map((row) => {
      const r = row as Record<string, unknown>;
      return {
        role: (typeof r.role === "string" ? r.role : "user") as "user" | "manager",
        text: String(r.text ?? ""),
        aiSuggestion: typeof r.ai_suggestion === "string" ? r.ai_suggestion : undefined,
        aiConfidence: typeof r.ai_confidence === "number" ? r.ai_confidence : undefined,
        timestamp: Number(r.created_at) * 1000,
      };
    });
  }
}
