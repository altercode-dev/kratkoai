import { Hono, type Context } from "hono";
import { AppEnv } from "../types/hono";
import { isTicketStatus, TicketStatus } from "../types/env";
import { loadOwnedChat } from "../domain/chat";
import { getBotToken } from "../services/bot";
import { sendMessage } from "../services/telegram";
import { parsePositiveInt, SLA_MAP } from "../utils/helpers";
import { AppError } from "../utils/errors";
import type { ChatRepository, BroadcastEvent } from "../ports";

const MAX_HISTORY = 500;
const STATUS_ERROR = "Статус должен быть одним из: new, processing, resolved, closed, escalated";

const chats = new Hono<AppEnv>();

/**
 * PostgreSQL is the only chat store now. The previous Cloudflare KV blobs —
 * a whole chat serialised per key behind a hand-maintained index — are gone,
 * along with the MAX_CHATS cap that silently evicted the oldest chats from
 * that index. See docs/MIGRATION_FINDINGS.md finding 4.
 */
function chatRepo(c: Context<AppEnv>): ChatRepository {
  const repo = c.get("services").chats;
  if (!repo) throw new AppError(503, "Chat storage unavailable");
  return repo;
}

/** Realtime is best-effort: the dashboard reconciles by polling /api/stream. */
async function broadcast(c: Context<AppEnv>, orgId: string, event: BroadcastEvent): Promise<void> {
  const realtime = c.get("services").realtime;
  if (!realtime) return;

  try {
    await realtime.broadcast(`org:${orgId}`, event);
  } catch (error) {
    c.get("logger").error("Realtime broadcast failed", { error: String(error), orgId });
  }
}

chats.get("/history", async (c) => {
  const auth = c.get("auth");
  const url = new URL(c.req.url);

  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), MAX_HISTORY), MAX_HISTORY);
  const since = parsePositiveInt(url.searchParams.get("since"), 0);
  const rawStatus = url.searchParams.get("status");
  const chatId = url.searchParams.get("chatId");

  const result = await chatRepo(c).getChats(auth.orgId, {
    limit,
    since: since > 0 ? since : undefined,
    status: isTicketStatus(rawStatus) ? rawStatus : undefined,
    chatId: chatId ?? undefined,
  });

  return c.json({ chats: result, tickets: result, total: result.length, limit });
});

chats.post("/send", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
  const logger = c.get("logger");
  const repo = chatRepo(c);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object") return c.json({ error: "chatId и text обязательны" }, 400);
  const b = body as Record<string, unknown>;
  if (typeof b.text !== "string" || b.text.trim().length === 0) {
    return c.json({ error: "chatId и text обязательны" }, 400);
  }

  const chatIdRaw = b.chatId ?? b.ticketId;
  if (chatIdRaw === undefined || chatIdRaw === null) {
    return c.json({ error: "chatId и text обязательны" }, 400);
  }

  const result = await loadOwnedChat(repo, auth.orgId, chatIdRaw as string | number);
  if ("error" in result) return result.error;
  const chat = result;

  const trimmed = b.text.trim();
  const token = await getBotToken(
    svc.cache,
    auth.orgId,
    svc.config.telegramToken,
    svc.config.encryptionKey,
  );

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

  // Persist only once Telegram has accepted the message, so the dashboard
  // never shows a reply the customer did not actually receive.
  const now = Date.now();
  await repo.addMessage(chat.id, { role: "manager", text: trimmed });
  await repo.updateStatus(chat.id, auth.orgId, "resolved");

  chat.messages.push({ role: "manager", text: trimmed, timestamp: now });
  chat.status = "resolved";
  chat.updatedAt = now;

  await broadcast(c, auth.orgId, { type: "chat:updated", chatId: chat.id, timestamp: now });

  return c.json({ ok: true, chat, ticket: chat });
});

async function setStatus(c: Context<AppEnv>) {
  const auth = c.get("auth");
  const repo = chatRepo(c);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const status = (body as Record<string, unknown> | null)?.status;
  if (!body || typeof body !== "object" || !isTicketStatus(status)) {
    return c.json({ error: STATUS_ERROR }, 400);
  }

  const result = await loadOwnedChat(repo, auth.orgId, c.req.param("id") ?? "");
  if ("error" in result) return result.error;
  const chat = result;

  await repo.updateStatus(chat.id, auth.orgId, status);

  chat.status = status as TicketStatus;
  chat.updatedAt = Date.now();

  return c.json({ ok: true, chat, ticket: chat });
}

chats.post("/:id/status", setStatus);
chats.post("/ticket/:id/status", setStatus);

chats.post("/:id/regenerate", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");
  const repo = chatRepo(c);

  const result = await loadOwnedChat(repo, auth.orgId, c.req.param("id"));
  if ("error" in result) return result.error;
  const chat = result;

  const targetMessage = [...chat.messages].reverse().find((m) => m.role === "user");
  if (!targetMessage) {
    return c.json({ error: "В чате нет пользовательских сообщений для регенерации" }, 400);
  }

  const { callAI } = await import("../services/ai");

  const knowledge = svc.knowledge ? (await svc.knowledge.get(auth.orgId)).content : "";
  const ai = await callAI(targetMessage.text, knowledge, svc.llm);

  targetMessage.aiSuggestion = ai.reply;
  targetMessage.aiConfidence = ai.confidence;
  chat.priority = ai.priority;
  chat.category = ai.category;
  chat.slaMinutes = SLA_MAP[ai.priority];
  chat.updatedAt = Date.now();

  await repo.upsertChat(chat);

  return c.json({ ok: true, chat, ticket: chat });
});

export default chats;
