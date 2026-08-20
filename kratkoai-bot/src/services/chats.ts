import { Chat, ChatMessage, AuthContext } from "../types/env";
import type { CachePort } from "../ports";
import { TTL_SECONDS, MAX_CHATS } from "../utils/helpers";

/**
 * Chat storage on the cache port.
 *
 * NOTE: this is the primary chat store today — whole chats are kept as JSON
 * blobs behind a hand-maintained index. That pattern does not survive the
 * migration: it should become tables in PostgreSQL, not keys in Redis. See
 * docs/MIGRATION_FINDINGS.md, finding 4.
 */

interface ChatIndex {
  ids: string[];
  counter: number;
}

function chatKey(orgId: string, chatId: string | number): string {
  return `chat:${orgId}:${chatId}`;
}

function indexKey(orgId: string): string {
  return `__index__:${orgId}`;
}

function lastUpdateKey(orgId: string): string {
  return `__last_update__:${orgId}`;
}

async function getIndex(cache: CachePort, orgId: string): Promise<ChatIndex> {
  const raw = await cache.get(indexKey(orgId));
  return raw ? JSON.parse(raw) : { ids: [], counter: 0 };
}

async function saveIndex(cache: CachePort, orgId: string, index: ChatIndex): Promise<void> {
  await cache.put(indexKey(orgId), JSON.stringify(index));
}

export async function getChat(
  cache: CachePort,
  orgId: string,
  chatId: string | number,
): Promise<Chat | null> {
  const raw = await cache.get(chatKey(orgId, chatId));
  return raw ? JSON.parse(raw) : null;
}

export async function saveChat(cache: CachePort, chat: Chat): Promise<void> {
  chat.version = (chat.version ?? 0) + 1;
  await cache.put(chatKey(chat.orgId, chat.chatId), JSON.stringify(chat), {
    expirationTtlSeconds: TTL_SECONDS,
  });
}

export async function ensureChatIndex(
  cache: CachePort,
  orgId: string,
  chatId: number,
): Promise<void> {
  const index = await getIndex(cache, orgId);
  const id = String(chatId);
  if (!index.ids.includes(id)) {
    index.ids.push(id);
    if (index.ids.length > MAX_CHATS) index.ids.splice(0, index.ids.length - MAX_CHATS);
    await saveIndex(cache, orgId, index);
  }
}

export async function bumpLastUpdate(cache: CachePort, orgId: string): Promise<void> {
  await cache.put(lastUpdateKey(orgId), String(Date.now()));
}

export async function listChats(cache: CachePort, orgId: string): Promise<Chat[]> {
  const index = await getIndex(cache, orgId);
  const loaded = await Promise.all(index.ids.map((id) => getChat(cache, orgId, id)));
  const chats = loaded.filter((c): c is Chat => c !== null && c.orgId === orgId);
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  return chats;
}

export async function loadOwnedChat(
  cache: CachePort,
  auth: AuthContext,
  chatIdRaw: string | number,
): Promise<Chat | { error: Response }> {
  const chatId = typeof chatIdRaw === "number" ? chatIdRaw : Number.parseInt(chatIdRaw, 10);
  if (!Number.isFinite(chatId)) {
    return {
      error: new Response(JSON.stringify({ error: "Invalid chatId" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }
  const chat = await getChat(cache, auth.orgId, chatId);
  if (!chat || chat.orgId !== auth.orgId) {
    return {
      error: new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      }),
    };
  }
  return chat;
}

export function latestUserMessage(chat: Chat): ChatMessage | null {
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    if (chat.messages[i]?.role === "user") return chat.messages[i];
  }
  return null;
}

export function responseTimeMs(chat: Chat): number | null {
  let lastUserTimestamp: number | null = null;
  for (const message of chat.messages) {
    if (message.role === "user") {
      lastUserTimestamp = message.timestamp;
      continue;
    }
    if (message.role === "manager" && lastUserTimestamp !== null) {
      return message.timestamp - lastUserTimestamp;
    }
  }
  return null;
}

export async function getLastUpdate(cache: CachePort, orgId: string): Promise<number> {
  const raw = await cache.get(lastUpdateKey(orgId));
  if (!raw) return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
