import { Hono } from "hono";
import { Env, AuthContext, isTicketStatus } from "../types/env";
import { listChats, loadOwnedChat, saveChat, ensureChatIndex, bumpLastUpdate } from "../services/chats";
import { getBotToken } from "../services/bot";
import { sendMessage } from "../services/telegram";
import { parsePositiveInt } from "../utils/helpers";
import { D1ChatRepository } from "../adapters/cloudflare/d1-chat-repository";
import { Logger } from "../utils/logger";

const chats = new Hono<{ Bindings: Env; Variables: { auth: AuthContext; logger: Logger } }>();

function getAuth(c: any): AuthContext {
  return c.get("auth");
}

chats.get("/history", async (c) => {
  const auth = getAuth(c);
  const url = new URL(c.req.url);
  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), 500), 500);
  const since = parsePositiveInt(url.searchParams.get("since"), 0);
  const rawStatus = url.searchParams.get("status");
  const statusFilter = isTicketStatus(rawStatus) ? rawStatus : null;
  const chatIdFilter = url.searchParams.get("chatId");

  let chatsList = await listChats(c.env, auth.orgId);
  if (since > 0) chatsList = chatsList.filter((ch) => ch.updatedAt > since);
  if (statusFilter) chatsList = chatsList.filter((ch) => ch.status === statusFilter);
  if (chatIdFilter) chatsList = chatsList.filter((ch) => String(ch.chatId) === chatIdFilter);

  const result = chatsList.slice(0, limit);
  return c.json({ chats: result, tickets: result, total: chatsList.length, limit });
});

chats.post("/send", async (c) => {
  const auth = getAuth(c);
  const logger = c.get("logger");
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object") return c.json({ error: "chatId и text обязательны" }, 400);
  const b = body as Record<string, unknown>;
  if (typeof b.text !== "string" || b.text.trim().length === 0) return c.json({ error: "chatId и text обязательны" }, 400);

  const chatIdRaw = b.chatId ?? b.ticketId;
  if (chatIdRaw === undefined || chatIdRaw === null) return c.json({ error: "chatId и text обязательны" }, 400);

  const result = await loadOwnedChat(c.env, auth, chatIdRaw as string | number);
  if ("error" in result) return result.error;
  const chat = result;

  const trimmed = (b.text as string).trim();
  const token = await getBotToken(c.env, auth.orgId);

  let tgData: { ok: boolean; description?: string };
  try {
    tgData = await sendMessage(token, chat.chatId, trimmed);
  } catch (error) {
    logger.error("Telegram fetch failed", { error: String(error), orgId: auth.orgId });
    return c.json({ error: "Telegram upstream unavailable" }, 502);
  }

  if (!tgData.ok) {
    logger.error("Telegram error", { description: tgData.description, orgId: auth.orgId });
    return c.json({ error: tgData.description ?? "Telegram error" }, 502);
  }

  const now = Date.now();
  chat.messages.push({ role: "manager", text: trimmed, timestamp: now });
  chat.status = "resolved";
  chat.updatedAt = now;

  await Promise.all([
    saveChat(c.env, chat),
    ensureChatIndex(c.env, auth.orgId, chat.chatId),
    bumpLastUpdate(c.env, auth.orgId),
    c.env.DB ? new D1ChatRepository(c.env.DB).upsertChat(chat) : Promise.resolve(),
  ]);

  // Broadcast via Durable Object
  if (c.env.CHAT_ROOM) {
    try {
      const durableId = c.env.CHAT_ROOM.idFromName(`org:${auth.orgId}`);
      const stub = c.env.CHAT_ROOM.get(durableId);
      await stub.fetch(`http://do/broadcast`, {
        method: "POST",
        body: JSON.stringify({ type: "chat:updated", chatId: chat.id, timestamp: now }),
      });
    } catch { /* DO unavailable */ }
  }

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/:id/status", async (c) => {
  const auth = getAuth(c);
  const chatIdRaw = c.req.param("id");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" || !isTicketStatus((body as Record<string, unknown>).status)) {
    return c.json({ error: "Статус должен быть одним из: new, processing, resolved, closed, escalated" }, 400);
  }

  const result = await loadOwnedChat(c.env, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  chat.status = (body as Record<string, unknown>).status as any;
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(c.env, chat),
    ensureChatIndex(c.env, auth.orgId, chat.chatId),
    bumpLastUpdate(c.env, auth.orgId),
    c.env.DB ? new D1ChatRepository(c.env.DB).upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/:id/regenerate", async (c) => {
  const auth = getAuth(c);
  const chatIdRaw = c.req.param("id");

  const result = await loadOwnedChat(c.env, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  let targetMessage = null;
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    if (chat.messages[i]?.role === "user") {
      targetMessage = chat.messages[i];
      break;
    }
  }

  if (!targetMessage) {
    return c.json({ error: "В чате нет пользовательских сообщений для регенерации" }, 400);
  }

  const { callAI } = await import("../services/ai");
  const { D1KnowledgeRepository } = await import("../adapters/cloudflare/d1-knowledge-repository");
  let knowledge = "";
  if (c.env.DB) {
    const kbDB = new D1KnowledgeRepository(c.env.DB);
    const kb = await kbDB.get(auth.orgId);
    knowledge = kb.content;
  } else {
    const { getKnowledge } = await import("../services/knowledge");
    const kb = await getKnowledge(c.env, auth.orgId);
    knowledge = kb.content;
  }

  const ai = await callAI(targetMessage.text, knowledge, c.env);

  targetMessage.aiSuggestion = ai.reply;
  targetMessage.aiConfidence = ai.confidence;
  chat.priority = ai.priority;
  chat.category = ai.category;
  const { SLA_MAP } = await import("../utils/helpers");
  chat.slaMinutes = SLA_MAP[ai.priority];
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(c.env, chat),
    bumpLastUpdate(c.env, auth.orgId),
    c.env.DB ? new D1ChatRepository(c.env.DB).upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/ticket/:id/status", async (c) => {
  const auth = getAuth(c);
  const chatIdRaw = c.req.param("id");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" || !isTicketStatus((body as Record<string, unknown>).status)) {
    return c.json({ error: "Статус должен быть одним из: new, processing, resolved, closed, escalated" }, 400);
  }

  const result = await loadOwnedChat(c.env, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  chat.status = (body as Record<string, unknown>).status as any;
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(c.env, chat),
    ensureChatIndex(c.env, auth.orgId, chat.chatId),
    bumpLastUpdate(c.env, auth.orgId),
    c.env.DB ? new D1ChatRepository(c.env.DB).upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

export default chats;
