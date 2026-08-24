import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { normalizeUpdate, TelegramUpdate } from "../services/telegram";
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

  // Idempotency. Telegram redelivers an update until it gets a 2xx, and each
  // redelivery re-enters this handler with a fresh Date.now() — so timestamp
  // based deduplication in the database does not catch it. update_id is
  // stable across retries and is the only reliable key.
  const updateKey =
    typeof update.update_id === "number" ? `tg:update:${orgId}:${update.update_id}` : null;

  if (updateKey && (await svc.cache.get(updateKey))) {
    console.log(`[webhook] org=${orgId} update=${update.update_id} already processed`);
    return c.text("OK");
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
  if (!knowledge && svc.knowledge) {
    knowledge = (await svc.knowledge.get(orgId)).content;
  }

  const ai = await callAI(userText, knowledge, svc.llm);

  if (!svc.chats) {
    // Returning 503 makes Telegram retry rather than dropping the customer's
    // message, which is what a silent best-effort write used to do.
    console.error("[webhook] chat storage unavailable; returning 503 for retry");
    return c.text("Service Unavailable", 503);
  }

  const now = Date.now();
  const existing = await svc.chats.getChat(orgId, String(chatId));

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

  await svc.chats.upsertChat(chat);

  // Marked as processed only after the write succeeds. Marking beforehand
  // would turn a mid-processing crash into a silently dropped customer
  // message, which is worse than the small chance of a duplicate from two
  // deliveries genuinely overlapping in flight.
  if (updateKey) {
    await svc.cache.put(updateKey, "1", { expirationTtlSeconds: 86_400 });
  }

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
