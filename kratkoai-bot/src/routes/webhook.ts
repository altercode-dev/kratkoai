import { Hono } from "hono";
import { Env } from "../types/env";
import { normalizeUpdate, TelegramUpdate } from "../services/telegram";
import { getChat, saveChat, ensureChatIndex, bumpLastUpdate } from "../services/chats";
import { callAI } from "../services/ai";
import { SLA_MAP } from "../utils/helpers";
import { D1BotRepository } from "../adapters/cloudflare/d1-bot-repository";
import { D1ChatRepository } from "../adapters/cloudflare/d1-chat-repository";
import { D1KnowledgeRepository } from "../adapters/cloudflare/d1-knowledge-repository";
import { queryKnowledge } from "../services/rag";

const webhook = new Hono<{ Bindings: Env }>();

webhook.get("/", (c) => c.text("OK"));
webhook.on("HEAD", "/", (c) => c.text("OK"));

webhook.post("/", async (c) => {
  const env = c.env;
  const secretHeader = c.req.header("X-Telegram-Bot-Api-Secret-Token");

  let orgId: string | null = null;

  // Webhook secret validation (new approach)
  if (secretHeader) {
    orgId = await env.MESSAGES_DB.get(`webhook_secret:${secretHeader}`);
    if (!orgId && env.WEBHOOK_SECRET && secretHeader === env.WEBHOOK_SECRET) {
      // Global webhook secret — look up default bot owner
      const defaultToken = env.TELEGRAM_TOKEN;
      if (env.DB) {
        const botDB = new D1BotRepository(env.DB);
        orgId = await botDB.getOrgByToken(defaultToken);
      }
      if (!orgId) {
        const { getOrgIdByToken } = await import("../services/bot");
        orgId = await getOrgIdByToken(env, defaultToken);
      }
    }
  }

  // Fallback: token-in-URL approach (backward compat)
  if (!orgId) {
    const url = new URL(c.req.url);
    const incomingToken = url.searchParams.get("token") ?? env.TELEGRAM_TOKEN;

    if (env.DB) {
      const botDB = new D1BotRepository(env.DB);
      orgId = await botDB.getOrgByToken(incomingToken);
    }
    if (!orgId) {
      const { getOrgIdByToken } = await import("../services/bot");
      orgId = await getOrgIdByToken(env, incomingToken);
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
    if (env.VECTORIZE && env.AI) {
      knowledge = await queryKnowledge(orgId, userText, env);
    }
  } catch {
    // RAG unavailable
  }
  if (!knowledge) {
    if (env.DB) {
      const kbDB = new D1KnowledgeRepository(env.DB);
      const kb = await kbDB.get(orgId);
      knowledge = kb.content;
    } else {
      knowledge = (await env.MESSAGES_DB.get(`__knowledge__:${orgId}`)) ?? "";
    }
  }

  const ai = await callAI(userText, knowledge, env);

  const now = Date.now();
  const existing = await getChat(env, orgId, chatId);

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
    saveChat(env, chat),
    ensureChatIndex(env, orgId, chatId),
    bumpLastUpdate(env, orgId),
  ]);

  const d1Promise = env.DB ? (async () => {
    const chatDB = new D1ChatRepository(env.DB);
    await chatDB.upsertChat(chat);
  })() : Promise.resolve();

  await Promise.all([kvPromise, d1Promise]);

  if (env.CHAT_ROOM) {
    try {
      const durableId = env.CHAT_ROOM.idFromName(`org:${orgId}`);
      const stub = env.CHAT_ROOM.get(durableId);
      await stub.fetch(`http://do/broadcast`, {
        method: "POST",
        body: JSON.stringify({ type: "new:message", chatId: chat.id, timestamp: now }),
      });
    } catch {
      // DO unavailable
    }
  }

  console.log(
    `[webhook] org=${orgId} kind=${kind} chat=${chat.id} from=${senderName} priority=${chat.priority}`
  );
  return c.text("OK");
});

export default webhook;
