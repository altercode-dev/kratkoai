/**
 * Persistence ports.
 *
 * These are repository interfaces, not a SQL abstraction. That is deliberate:
 * abstracting at the query level would leak SQLite dialect (`unixepoch()`,
 * `INSERT OR REPLACE`, `?` placeholders) into every caller and buy no real
 * portability. Abstracting at the repository level lets the D1 adapter keep
 * its SQLite SQL verbatim while the PostgreSQL adapter writes idiomatic
 * Postgres behind the same method signatures.
 *
 * Backed by Cloudflare D1 today, Managed PostgreSQL after the migration.
 */

import { Chat, ChatMessage } from "../types/env";

// ---------------------------------------------------------------- chats

export interface ChatFilters {
  status?: string;
  limit?: number;
  /**
   * Unix MILLISECONDS. Returns chats updated strictly after this point.
   *
   * Milliseconds to match `Chat.updatedAt` and the value the dashboard polls
   * with; adapters convert to whatever their storage uses.
   */
  since?: number;
  chatId?: string;
}

export interface NewChat {
  id: string;
  chatId: number;
  orgId: string;
  senderName: string;
  senderUsername?: string;
  priority?: string;
  category?: string;
}

export interface NewMessage {
  role: "user" | "manager" | "system";
  text: string;
  aiSuggestion?: string;
  aiConfidence?: number;
}

export interface ChatStats {
  total: number;
  today: number;
  byStatus: Record<string, number>;
  byCategory: Record<string, number>;
}

export interface ChatRepository {
  getChats(orgId: string, filters?: ChatFilters): Promise<Chat[]>;
  getChat(orgId: string, chatId: string): Promise<Chat | null>;
  createChat(data: NewChat): Promise<void>;
  addMessage(chatId: string, message: NewMessage): Promise<void>;
  /** Returns false when no row matched, so callers can 404 correctly. */
  updateStatus(chatId: string, orgId: string, status: string): Promise<boolean>;
  upsertChat(chat: Chat): Promise<void>;
  getStats(orgId: string): Promise<ChatStats>;
  search(orgId: string, query: string): Promise<Chat[]>;
  /**
   * When this organisation's chats last changed, in unix milliseconds, or 0
   * if it has none. The dashboard polls this to decide whether to refetch.
   *
   * Derived from the chats themselves rather than kept as a separate counter,
   * so it cannot drift out of step with the data it describes.
   */
  getLastUpdate(orgId: string): Promise<number>;
  /** Organisations that own at least one chat in any of these statuses. Used by retention. */
  listOrgIdsByStatus(statuses: string[]): Promise<string[]>;
}

// ------------------------------------------------------------ organisations

/**
 * Every other table carries a foreign key to `organizations`, but nothing in
 * the application has ever written a row to it — see docs/MIGRATION_FINDINGS.md.
 * This port exists so the PostgreSQL adapter can establish the parent row
 * before any dependent write.
 */
export interface OrganizationRepository {
  /** Create the organisation if absent. Must be safe to call on every write path. */
  ensure(orgId: string, name?: string): Promise<void>;
}

// ------------------------------------------------------------- settings

export interface SettingsRepository {
  /** Raw stored settings, or null when the organisation has none. Defaults are applied by callers. */
  get(orgId: string): Promise<Record<string, unknown> | null>;
  upsert(orgId: string, settings: Record<string, unknown>): Promise<void>;
}

// ------------------------------------------------------------ knowledge

export interface KnowledgeRecord {
  content: string;
  /** Unix milliseconds. Zero when the organisation has no knowledge base. */
  updatedAt: number;
}

export interface KnowledgeRepository {
  get(orgId: string): Promise<KnowledgeRecord>;
  /** Returns the new updatedAt in unix milliseconds. */
  upsert(orgId: string, content: string): Promise<number>;
}

// ------------------------------------------------------------------ bot

export interface BotRepository {
  getBotToken(orgId: string): Promise<string | null>;
  getOrgByToken(botToken: string): Promise<string | null>;
  save(orgId: string, botToken: string, botUsername: string): Promise<void>;
  delete(orgId: string): Promise<void>;
}

// ----------------------------------------------------------------- gdpr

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

export interface GdprExportData {
  exportedAt: string;
  orgId: string;
  chats: GdprChatExport[];
  messages: GdprMessageExport[];
  settings: Record<string, unknown> | null;
  knowledgeBase: { content: string; updatedAt: number } | null;
  bot: { botUsername: string; connectedAt: number } | null;
}

export interface GdprDeletionSummary {
  messagesDeleted: number;
  chatsDeleted: number;
  knowledgeBaseDeleted: boolean;
  botTokenDeleted: boolean;
  settingsDeleted: boolean;
  kvEntriesDeleted: number;
  /**
   * Whether the organisation's embeddings were erased. Reported rather than
   * assumed: the Vectorize adapter cannot delete by filter, so on Cloudflare
   * this is false and the erasure is incomplete. A compliance endpoint must
   * not claim to have deleted data it could not reach.
   */
  vectorsDeleted: boolean;
}

export interface GdprRepository {
  exportChats(orgId: string): Promise<GdprChatExport[]>;
  exportMessages(orgId: string): Promise<GdprMessageExport[]>;
  exportSettings(orgId: string): Promise<Record<string, unknown> | null>;
  exportKnowledgeBase(orgId: string): Promise<{ content: string; updatedAt: number } | null>;
  exportBotInfo(orgId: string): Promise<{ botUsername: string; connectedAt: number } | null>;
  deleteMessages(orgId: string): Promise<number>;
  deleteChats(orgId: string): Promise<number>;
  deleteKnowledgeBase(orgId: string): Promise<boolean>;
  deleteBotToken(orgId: string): Promise<boolean>;
  deleteSettings(orgId: string): Promise<boolean>;
  /**
   * Chats past their retention window, scoped to one organisation.
   *
   * The orgId parameter is not optional cosmetics: the original signature
   * omitted it while the caller looped per organisation, so the first
   * organisation processed deleted every tenant's expired chats. See
   * docs/MIGRATION_FINDINGS.md finding 7.
   */
  getStaleChats(orgId: string, retentionDays: number, statuses: string[]): Promise<string[]>;
  deleteMessagesByChatIds(chatIds: string[]): Promise<number>;
  deleteChatsByIds(chatIds: string[]): Promise<number>;
}

// Re-exported so callers importing repository types don't also need types/env.
export type { Chat, ChatMessage };
