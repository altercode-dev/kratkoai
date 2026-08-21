import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { isTicketStatus, TicketStatus } from "../types/env";
import { listChats, loadOwnedChat, saveChat, ensureChatIndex, bumpLastUpdate } from "../services/chats";
import { getBotToken } from "../services/bot";
import { sendMessage } from "../services/telegram";
import { parsePositiveInt } from "../utils/helpers";

const chats = new Hono<AppEnv>();

chats.get("/history", async (c) => {
  const auth = c.get("auth");
  const url = new URL(c.req.url);
  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), 500), 500);
  const since = parsePositiveInt(url.searchParams.get("since"), 0);
  const rawStatus = url.searchParams.get("status");
  const statusFilter = isTicketStatus(rawStatus) ? rawStatus : null;
  const chatIdFilter = url.searchParams.get("chatId");

  let chatsList = await listChats(c.get("services").cache, auth.orgId);
  if (since > 0) chatsList = chatsList.filter((ch) => ch.updatedAt > since);
  if (statusFilter) chatsList = chatsList.filter((ch) => ch.status === statusFilter);
  if (chatIdFilter) chatsList = chatsList.filter((ch) => String(ch.chatId) === chatIdFilter);

  const result = chatsList.slice(0, limit);
  return c.json({ chats: result, tickets: result, total: chatsList.length, limit });
});

chats.post("/send", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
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

  const result = await loadOwnedChat(svc.cache, auth, chatIdRaw as string | number);
  if ("error" in result) return result.error;
  const chat = result;

  const trimmed = (b.text as string).trim();
  const token = await getBotToken(svc.cache, auth.orgId, svc.config.telegramToken, svc.config.encryptionKey);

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
    saveChat(svc.cache, chat),
    ensureChatIndex(svc.cache, auth.orgId, chat.chatId),
    bumpLastUpdate(svc.cache, auth.orgId),
    svc.chats ? svc.chats.upsertChat(chat) : Promise.resolve(),
  ]);

  if (svc.realtime) {
    try {
      await svc.realtime.broadcast(`org:${auth.orgId}`, {
        type: "chat:updated",
        chatId: chat.id,
        timestamp: now,
      });
    } catch { /* realtime unavailable */ }
  }

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/:id/status", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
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

  const result = await loadOwnedChat(svc.cache, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  chat.status = (body as Record<string, unknown>).status as TicketStatus;
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(svc.cache, chat),
    ensureChatIndex(svc.cache, auth.orgId, chat.chatId),
    bumpLastUpdate(svc.cache, auth.orgId),
    svc.chats ? svc.chats.upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/:id/regenerate", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
  const chatIdRaw = c.req.param("id");

  const result = await loadOwnedChat(svc.cache, auth, chatIdRaw);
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

  // Reads the D1 mirror first, matching the pre-refactor behaviour. That
  // mirror is empty in practice -- see docs/MIGRATION_FINDINGS.md finding 1 --
  // so this is knowingly preserved here and fixed with the PostgreSQL port.
  let knowledge = "";
  if (svc.knowledge) {
    const kb = await svc.knowledge.get(auth.orgId);
    knowledge = kb.content;
  } else {
    const { getKnowledge } = await import("../services/knowledge");
    const kb = await getKnowledge(svc.cache, auth.orgId);
    knowledge = kb.content;
  }

  const ai = await callAI(targetMessage.text, knowledge, svc.llm);

  targetMessage.aiSuggestion = ai.reply;
  targetMessage.aiConfidence = ai.confidence;
  chat.priority = ai.priority;
  chat.category = ai.category;
  const { SLA_MAP } = await import("../utils/helpers");
  chat.slaMinutes = SLA_MAP[ai.priority];
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(svc.cache, chat),
    bumpLastUpdate(svc.cache, auth.orgId),
    svc.chats ? svc.chats.upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

chats.post("/ticket/:id/status", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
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

  const result = await loadOwnedChat(svc.cache, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  chat.status = (body as Record<string, unknown>).status as TicketStatus;
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(svc.cache, chat),
    ensureChatIndex(svc.cache, auth.orgId, chat.chatId),
    bumpLastUpdate(svc.cache, auth.orgId),
    svc.chats ? svc.chats.upsertChat(chat) : Promise.resolve(),
  ]);

  return c.json({ ok: true, chat, ticket: chat });
});

export default chats;
