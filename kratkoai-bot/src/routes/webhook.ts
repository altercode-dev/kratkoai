import { Hono } from "hono";
import { Env } from "../types/env";
import { getOrgIdByToken } from "../services/bot";
import { normalizeUpdate, TelegramUpdate } from "../services/telegram";
import { getChat, saveChat, ensureChatIndex, bumpLastUpdate } from "../services/chats";
import { getKnowledge } from "../services/knowledge";
import { callAI } from "../services/ai";
import { SLA_MAP } from "../utils/helpers";

const webhook = new Hono<{ Bindings: Env }>();

webhook.get("/", (c) => c.text("OK"));
webhook.on("HEAD", "/", (c) => c.text("OK"));

webhook.post("/", async (c) => {
  const env = c.env;
  const url = new URL(c.req.url);
  const incomingToken = url.searchParams.get("token") ?? env.TELEGRAM_TOKEN;
  const orgId = await getOrgIdByToken(env, incomingToken);

  if (!orgId) {
    console.error(
      `[webhook] no tenant binding for token suffix=…${incomingToken.slice(-6)}; returning 503 for retry`
    );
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

  const knowledge = (await env.MESSAGES_DB.get(`__knowledge__:${orgId}`)) ?? "";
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
  chat.status = "new";

  await Promise.all([
    saveChat(env, chat),
    ensureChatIndex(env, orgId, chatId),
    bumpLastUpdate(env, orgId),
  ]);

  console.log(
    `[webhook] org=${orgId} kind=${kind} chat=${chat.id} from=${senderName} priority=${chat.priority}`
  );
  return c.text("OK");
});

export default webhook;
