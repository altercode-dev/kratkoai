import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { normalizeUpdate, TelegramUpdate } from "../services/telegram";
import { getChat, saveChat, ensureChatIndex, bumpLastUpdate } from "../services/chats";
import { getOrgIdByToken } from "../services/bot";
import { callAI } from "../services/ai";
import { SLA_MAP } from "../utils/helpers";
import { queryKnowledge } from "../services/rag";

const webhook = new Hono<AppEnv>();

webhook.get("/", (c) => c.text("OK"));
webhook.on("HEAD", "/", (c) => c.text("OK"));

webhook.post("/", async (c) => {
  const svc = c.get("services");
  const secretHeader = c.req.header("X-Telegram-Bot-Api-Secret-Token");

  let orgId: string | null = null;

  // Webhook secret validation (new approach)
  if (secretHeader) {
    orgId = await svc.cache.get(`webhook_secret:${secretHeader}`);
    if (!orgId && svc.config.webhookSecret && secretHeader === svc.config.webhookSecret) {
      // Global webhook secret — look up default bot owner
      const defaultToken = svc.config.telegramToken;
      if (svc.bots) {
        orgId = await svc.bots.getOrgByToken(defaultToken);
      }
      if (!orgId) {
        orgId = await getOrgIdByToken(svc.cache, defaultToken);
      }
    }
  }

  // Fallback: token-in-URL approach (backward compat)
  if (!orgId) {
    const url = new URL(c.req.url);
    const incomingToken = url.searchParams.get("token") ?? svc.config.telegramToken;

    if (svc.bots) {
      orgId = await svc.bots.getOrgByToken(incomingToken);
    }
    if (!orgId) {
      orgId = await getOrgIdByToken(svc.cache, incomingToken);
    }
  }

  if (!orgId) {
    console.error("[webhook] no tenant binding; returning 503 for retry");
    return c.text("Service Unavailable", 503);
  }

  const rawBody = await c.req.text();
  if (!rawBody.trim()) {
    return c.text("OK");
  }

  let update: TelegramUpdate;
  try {
    update = JSON.parse(rawBody) as TelegramUpdate;
  } catch {
    return c.text("Bad JSON", 400);
  }

  const normalized = normalizeUpdate(update);
  if ("skip" in normalized) {
    console.log(`[webhook] org=${orgId} skipped: ${normalized.skip}`);
    return c.text("OK");
  }
  const { chatId, text: userText, from, kind } = normalized;

  const senderName = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Unknown";
  const senderUsername = from.username ?? "";

  let knowledge = "";
  try {
    knowledge = await queryKnowledge(orgId, userText, svc.vectors, svc.embeddings);
  } catch {
    // RAG unavailable
  }
  if (!knowledge) {
    // Prefers the D1 mirror, which is empty in practice — see
    // docs/MIGRATION_FINDINGS.md finding 1. Behaviour preserved here
    // deliberately; the PostgreSQL port collapses these two stores.
    if (svc.knowledge) {
      const kb = await svc.knowledge.get(orgId);
      knowledge = kb.content;
    } else {
      knowledge = (await svc.cache.get(`__knowledge__:${orgId}`)) ?? "";
    }
  }

  const ai = await callAI(userText, knowledge, svc.llm);

  const now = Date.now();
  const existing = await getChat(svc.cache, orgId, chatId);

  const chat = existing ?? {
    id: String(chatId),
    chatId,
    orgId,
    senderName,
    senderUsername,
    status: "new" as const,
    priority: ai.priority,
    category: ai.category,
    messages: [],
    createdAt: now,
    updatedAt: now,
    slaMinutes: SLA_MAP[ai.priority],
  };

  chat.senderName = chat.senderName || senderName;
  chat.senderUsername = chat.senderUsername || senderUsername;
  chat.priority = ai.priority;
  chat.category = ai.category;
  chat.slaMinutes = SLA_MAP[ai.priority];

  chat.messages.push({
    role: "user",
    text: userText,
    aiSuggestion: ai.reply,
    aiConfidence: ai.confidence,
    timestamp: now,
  });

  chat.updatedAt = now;

  if (!existing) {
    chat.status = "new";
  }

  const kvPromise = Promise.all([
    saveChat(svc.cache, chat),
    ensureChatIndex(svc.cache, orgId, chatId),
    bumpLastUpdate(svc.cache, orgId),
  ]);

  const d1Promise = svc.chats ? svc.chats.upsertChat(chat) : Promise.resolve();

  await Promise.all([kvPromise, d1Promise]);

  if (svc.realtime) {
    try {
      await svc.realtime.broadcast(`org:${orgId}`, {
        type: "new:message",
        chatId: chat.id,
        timestamp: now,
      });
    } catch {
      // realtime unavailable
    }
  }

  console.log(
    `[webhook] org=${orgId} kind=${kind} chat=${chat.id} from=${senderName} priority=${chat.priority}`
  );
  return c.text("OK");
});

export default webhook;
