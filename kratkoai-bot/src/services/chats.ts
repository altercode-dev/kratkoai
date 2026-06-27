import { Chat, ChatMessage, TicketPriority, AuthContext, Env } from "../types/env";
import { SLA_MAP, TTL_SECONDS, MAX_CHATS } from "../utils/helpers";

interface KVIndex {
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

async function getIndex(env: Env, orgId: string): Promise<KVIndex> {
  const raw = await env.MESSAGES_DB.get(indexKey(orgId));
  return raw ? JSON.parse(raw) : { ids: [], counter: 0 };
}

async function saveIndex(env: Env, orgId: string, index: KVIndex): Promise<void> {
  await env.MESSAGES_DB.put(indexKey(orgId), JSON.stringify(index));
}

export async function getChat(env: Env, orgId: string, chatId: string | number): Promise<Chat | null> {
  const raw = await env.MESSAGES_DB.get(chatKey(orgId, chatId));
  return raw ? JSON.parse(raw) : null;
}

export async function saveChat(env: Env, chat: Chat): Promise<void> {
  chat.version = (chat.version ?? 0) + 1;
  await env.MESSAGES_DB.put(chatKey(chat.orgId, chat.chatId), JSON.stringify(chat), {
    expirationTtl: TTL_SECONDS,
  });
}

export async function ensureChatIndex(env: Env, orgId: string, chatId: number): Promise<void> {
  const index = await getIndex(env, orgId);
  const id = String(chatId);
  if (!index.ids.includes(id)) {
    index.ids.push(id);
    if (index.ids.length > MAX_CHATS) index.ids.splice(0, index.ids.length - MAX_CHATS);
    await saveIndex(env, orgId, index);
  }
}

export async function bumpLastUpdate(env: Env, orgId: string): Promise<void> {
  await env.MESSAGES_DB.put(lastUpdateKey(orgId), String(Date.now()));
}

export async function listChats(env: Env, orgId: string): Promise<Chat[]> {
  const index = await getIndex(env, orgId);
  const loaded = await Promise.all(index.ids.map((id) => getChat(env, orgId, id)));
  const chats = loaded.filter((c): c is Chat => c !== null && c.orgId === orgId);
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  return chats;
}

export async function loadOwnedChat(
  env: Env,
  auth: AuthContext,
  chatIdRaw: string | number,
): Promise<Chat | { error: Response }> {
  const chatId = typeof chatIdRaw === "number" ? chatIdRaw : Number.parseInt(chatIdRaw, 10);
  if (!Number.isFinite(chatId)) {
    return { error: new Response(JSON.stringify({ error: "Invalid chatId" }), { status: 400, headers: { "Content-Type": "application/json" } }) };
  }
  const chat = await getChat(env, auth.orgId, chatId);
  if (!chat || chat.orgId !== auth.orgId) {
    return { error: new Response(JSON.stringify({ error: "Not found" }), { status: 404, headers: { "Content-Type": "application/json" } }) };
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

export async function getLastUpdate(env: Env, orgId: string): Promise<number> {
  const raw = await env.MESSAGES_DB.get(lastUpdateKey(orgId));
  if (!raw) return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}
