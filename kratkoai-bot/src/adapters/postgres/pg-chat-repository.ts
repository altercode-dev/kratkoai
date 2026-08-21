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
import { SqlClient, toNumber, toEpochMillis } from "./client";

const DEFAULT_LIMIT = 50;
const SEARCH_LIMIT = 50;

function isTicketPriority(v: string): v is TicketPriority {
  return v === "P1" || v === "P2" || v === "P3";
}

function parseChatRow(r: Record<string, unknown>, messages: ChatMessage[]): Chat {
  return {
    id: String(r.id),
    chatId: toNumber(r.chat_id),
    orgId: String(r.org_id),
    senderName: String(r.sender_name ?? "Unknown"),
    senderUsername: String(r.sender_username ?? ""),
    status: (typeof r.status === "string" ? r.status : "new") as TicketStatus,
    priority: isTicketPriority(String(r.priority)) ? (String(r.priority) as TicketPriority) : "P2",
    category: String(r.category ?? "Other"),
    messages,
    createdAt: toEpochMillis(r.created_at),
    updatedAt: toEpochMillis(r.updated_at),
    slaMinutes: toNumber(r.sla_minutes, 120),
    version: toNumber(r.version, 1),
  };
}

function parseMessageRow(r: Record<string, unknown>): ChatMessage {
  return {
    role: (typeof r.role === "string" ? r.role : "user") as "user" | "manager",
    text: String(r.text ?? ""),
    aiSuggestion: typeof r.ai_suggestion === "string" ? r.ai_suggestion : undefined,
    aiConfidence: r.ai_confidence === null || r.ai_confidence === undefined
      ? undefined
      : toNumber(r.ai_confidence),
    timestamp: toEpochMillis(r.created_at),
  };
}

export class PgChatRepository implements ChatRepository {
  constructor(
    private sql: SqlClient,
    private organizations: OrganizationRepository,
  ) {}

  async getChats(orgId: string, filters?: ChatFilters): Promise<Chat[]> {
    const conditions = ["org_id = $1"];
    const params: unknown[] = [orgId];

    if (filters?.status) {
      params.push(filters.status);
      conditions.push(`status = $${params.length}`);
    }
    if (filters?.since) {
      params.push(new Date(filters.since));
      conditions.push(`updated_at > $${params.length}`);
    }
    if (filters?.chatId) {
      params.push(Number.parseInt(filters.chatId, 10));
      conditions.push(`chat_id = $${params.length}`);
    }

    params.push(filters?.limit ?? DEFAULT_LIMIT);

    const { rows } = await this.sql.query(
      `SELECT * FROM chats
        WHERE ${conditions.join(" AND ")}
        ORDER BY updated_at DESC
        LIMIT $${params.length}`,
      params,
    );

    return this.withMessages(rows);
  }

  async getChat(orgId: string, chatId: string): Promise<Chat | null> {
    const { rows } = await this.sql.query(
      "SELECT * FROM chats WHERE id = $1 AND org_id = $2",
      [chatId, orgId],
    );
    if (rows.length === 0) return null;

    const messages = await this.getMessages(chatId);
    return parseChatRow(rows[0], messages);
  }

  async createChat(data: NewChat): Promise<void> {
    await this.organizations.ensure(data.orgId);

    const priority = data.priority ?? "P2";
    await this.sql.query(
      `INSERT INTO chats
         (id, chat_id, org_id, sender_name, sender_username, priority, category, sla_minutes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO NOTHING`,
      [
        data.id,
        data.chatId,
        data.orgId,
        data.senderName,
        data.senderUsername ?? "",
        priority,
        data.category ?? "Other",
        SLA_MAP[priority] ?? 120,
      ],
    );
  }

  async addMessage(chatId: string, message: NewMessage): Promise<void> {
    await this.sql.query(
      `INSERT INTO messages (chat_id, role, text, ai_suggestion, ai_confidence)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        chatId,
        message.role,
        message.text,
        message.aiSuggestion ?? null,
        message.aiConfidence ?? null,
      ],
    );

    await this.sql.query("UPDATE chats SET updated_at = now() WHERE id = $1", [chatId]);
  }

  async updateStatus(chatId: string, orgId: string, status: string): Promise<boolean> {
    const { rowCount } = await this.sql.query(
      "UPDATE chats SET status = $1, updated_at = now() WHERE id = $2 AND org_id = $3",
      [status, chatId, orgId],
    );
    return rowCount > 0;
  }

  async upsertChat(chat: Chat): Promise<void> {
    await this.organizations.ensure(chat.orgId);

    await this.sql.query(
      `INSERT INTO chats
         (id, chat_id, org_id, sender_name, sender_username, status, priority,
          category, sla_minutes, version, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 1, $10, $11)
       ON CONFLICT (id) DO UPDATE SET
         sender_name     = EXCLUDED.sender_name,
         sender_username = EXCLUDED.sender_username,
         status          = EXCLUDED.status,
         priority        = EXCLUDED.priority,
         category        = EXCLUDED.category,
         sla_minutes     = EXCLUDED.sla_minutes,
         updated_at      = EXCLUDED.updated_at,
         version         = chats.version + 1`,
      [
        chat.id,
        chat.chatId,
        chat.orgId,
        chat.senderName,
        chat.senderUsername,
        chat.status,
        chat.priority,
        chat.category,
        chat.slaMinutes,
        new Date(chat.createdAt),
        new Date(chat.updatedAt),
      ],
    );

    if (chat.messages.length === 0) return;

    // The unique dedupe index makes replays from Telegram webhook retries
    // no-ops instead of duplicating the customer's message.
    for (const msg of chat.messages) {
      await this.sql.query(
        `INSERT INTO messages (chat_id, role, text, ai_suggestion, ai_confidence, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT DO NOTHING`,
        [
          chat.id,
          msg.role,
          msg.text,
          msg.aiSuggestion ?? null,
          msg.aiConfidence ?? null,
          new Date(msg.timestamp),
        ],
      );
    }
  }

  async getStats(orgId: string): Promise<ChatStats> {
    const [totals, byStatus, byCategory] = await Promise.all([
      this.sql.query(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(*) FILTER (WHERE created_at > now() - interval '1 day')::int AS today
         FROM chats WHERE org_id = $1`,
        [orgId],
      ),
      this.sql.query(
        "SELECT status, COUNT(*)::int AS count FROM chats WHERE org_id = $1 GROUP BY status",
        [orgId],
      ),
      this.sql.query(
        "SELECT category, COUNT(*)::int AS count FROM chats WHERE org_id = $1 GROUP BY category",
        [orgId],
      ),
    ]);

    const statusMap: Record<string, number> = {};
    for (const row of byStatus.rows) statusMap[String(row.status)] = toNumber(row.count);

    const categoryMap: Record<string, number> = {};
    for (const row of byCategory.rows) categoryMap[String(row.category)] = toNumber(row.count);

    return {
      total: toNumber(totals.rows[0]?.total),
      today: toNumber(totals.rows[0]?.today),
      byStatus: statusMap,
      byCategory: categoryMap,
    };
  }

  async search(orgId: string, query: string): Promise<Chat[]> {
    // ILIKE rather than LIKE: SQLite's LIKE is case-insensitive for ASCII
    // only, so Cyrillic searches were effectively case-sensitive before.
    const pattern = `%${query}%`;
    const { rows } = await this.sql.query(
      `SELECT DISTINCT c.* FROM chats c
         LEFT JOIN messages m ON m.chat_id = c.id
        WHERE c.org_id = $1
          AND (c.sender_name ILIKE $2 OR m.text ILIKE $2 OR m.ai_suggestion ILIKE $2)
        ORDER BY c.updated_at DESC
        LIMIT ${SEARCH_LIMIT}`,
      [orgId, pattern],
    );

    return this.withMessages(rows);
  }

  async getLastUpdate(orgId: string): Promise<number> {
    const { rows } = await this.sql.query(
      "SELECT MAX(updated_at) AS last_update FROM chats WHERE org_id = $1",
      [orgId],
    );
    return toEpochMillis(rows[0]?.last_update);
  }

  async listOrgIdsByStatus(statuses: string[]): Promise<string[]> {
    if (statuses.length === 0) return [];

    const { rows } = await this.sql.query(
      "SELECT DISTINCT org_id FROM chats WHERE status = ANY($1)",
      [statuses],
    );
    return rows.map((row) => String(row.org_id));
  }

  private async withMessages(rows: Record<string, unknown>[]): Promise<Chat[]> {
    if (rows.length === 0) return [];

    const chatIds = rows.map((row) => String(row.id));
    const messagesByChatId = await this.getMessagesBulk(chatIds);

    return rows.map((row) => parseChatRow(row, messagesByChatId.get(String(row.id)) ?? []));
  }

  private async getMessages(chatId: string): Promise<ChatMessage[]> {
    const { rows } = await this.sql.query(
      "SELECT * FROM messages WHERE chat_id = $1 ORDER BY created_at ASC, id ASC",
      [chatId],
    );
    return rows.map(parseMessageRow);
  }

  private async getMessagesBulk(chatIds: string[]): Promise<Map<string, ChatMessage[]>> {
    const map = new Map<string, ChatMessage[]>();
    for (const chatId of chatIds) map.set(chatId, []);

    if (chatIds.length === 0) return map;

    const { rows } = await this.sql.query(
      "SELECT * FROM messages WHERE chat_id = ANY($1) ORDER BY created_at ASC, id ASC",
      [chatIds],
    );

    for (const row of rows) {
      map.get(String(row.chat_id))?.push(parseMessageRow(row));
    }
    return map;
  }
}
