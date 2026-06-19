import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

/**
 * KratkoAI — Cloudflare Worker Backend
 * =====================================
 * Эндпоинты:
 *   POST /webhook                    — Telegram webhook
 *   GET  /api/history                — История чатов
 *   POST /api/send                   — Отправить ответ в Telegram
 *   GET  /api/stream                 — Поллинг новых событий
 *   GET  /api/stats                  — Статистика для дашборда
 *   POST /api/ticket/:id/status      — Обновить статус чата (legacy route retained)
 *   POST /api/chat/:id/status        — Обновить статус чата
 *   POST /api/knowledge              — Загрузить/обновить базу знаний компании
 *   GET  /api/knowledge              — Получить текущую базу знаний
 *   POST /api/bot/connect            — Подключить Telegram бота
 *   POST /api/bot/disconnect         — Отключить бота
 *   GET  /api/bot/status             — Статус подключённого бота
 */

export interface Env {
  TELEGRAM_TOKEN: string;       // fallback токен
  OPENROUTER_API_KEY: string;
  MESSAGES_DB: KVNamespace;
  CLERK_ISSUER: string;
  CLERK_JWKS_URL: string;
  WORKER_URL?: string;          // deprecated fallback
  PUBLIC_WEBHOOK_URL?: string;  // preferred public URL for Telegram webhook
}

// ─── Types ────────────────────────────────────────────────────────────────────

const TICKET_STATUSES = ["new", "processing", "resolved", "closed", "escalated"] as const;
const TICKET_PRIORITIES = ["P1", "P2", "P3"] as const;

export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

const isTicketStatus = (v: unknown): v is TicketStatus =>
  typeof v === "string" && (TICKET_STATUSES as readonly string[]).includes(v);
const isTicketPriority = (v: unknown): v is TicketPriority =>
  typeof v === "string" && (TICKET_PRIORITIES as readonly string[]).includes(v);

export interface ChatMessage {
  role: "user" | "manager";
  text: string;
  aiSuggestion?: string;
  aiConfidence?: number;
  timestamp: number;
}

export interface Chat {
  id: string;
  chatId: number;
  orgId: string;
  senderName: string;
  senderUsername: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  slaMinutes: number;
}

interface KVIndex {
  ids: string[];
  counter: number;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const SLA_MAP: Record<TicketPriority, number> = { P1: 30, P2: 120, P3: 480 };
const TTL_SECONDS = 60 * 60 * 24 * 30;
const MAX_CHATS = 500;
let clerkJwksUrl = "";
let clerkJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getClerkJwks(env: Env): ReturnType<typeof createRemoteJWKSet> {
  if (!clerkJwks || clerkJwksUrl !== env.CLERK_JWKS_URL) {
    clerkJwks = createRemoteJWKSet(new URL(env.CLERK_JWKS_URL));
    clerkJwksUrl = env.CLERK_JWKS_URL;
  }
  return clerkJwks;
}

// ─── Auth ─────────────────────────────────────────────────────────────────────

const ORG_CLAIM_KEYS = ["org_id", "organization_id", "orgId"] as const;

interface ClerkPayload extends JWTPayload {
  sub: string;
  org_id?: string;
  organization_id?: string;
  orgId?: string;
  o?: { id?: string };
}

function isClerkPayload(p: JWTPayload): p is ClerkPayload {
  return typeof p.sub === "string" && p.sub.length > 0;
}

function extractOrgClaim(payload: ClerkPayload): string | null {
  for (const key of ORG_CLAIM_KEYS) {
    const v = payload[key];
    if (typeof v === "string" && v.length > 0) return v;
  }
  if (payload.o && typeof payload.o.id === "string" && payload.o.id.length > 0) {
    return payload.o.id;
  }
  return null;
}

export interface AuthContext {
  readonly userId: string;
  readonly orgId: string;
}

async function authenticate(request: Request, env: Env): Promise<AuthContext | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(match[1], getClerkJwks(env), { issuer: env.CLERK_ISSUER }));
  } catch (error) {
    console.error("[auth] Invalid Clerk token", error);
    return null;
  }

  if (!isClerkPayload(payload)) return null;

  const orgId = extractOrgClaim(payload);
  if (!orgId) {
    return { userId: payload.sub, orgId: `user:${payload.sub}` };
  }
  return { userId: payload.sub, orgId };
}

// ─── Input parsing helpers ────────────────────────────────────────────────────

async function readJson<T>(
  request: Request,
  guard: (v: unknown) => v is T
): Promise<T | null> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return null;
  }
  return guard(raw) ? raw : null;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null;
}

// ─── CORS & Response ──────────────────────────────────────────────────────────

function corsHeaders(request?: Request): HeadersInit {
  const origin = request?.headers.get("Origin") ?? request?.headers.get("origin");
  const allowOrigin = origin && origin.length > 0 ? origin : "*";

  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Vary": "Origin",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS, HEAD",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Requested-With",
    "Access-Control-Max-Age": "86400",
  };
}

function json(data: unknown, status = 200, request?: Request): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders(request) },
  });
}

function plain(text: string, status = 200, request?: Request): Response {
  return new Response(text, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8", ...corsHeaders(request) },
  });
}

// ─── Bot Token Helpers ────────────────────────────────────────────────────────
// ─── Bot Token Helpers ────────────────────────────────────────────────────────

async function saveBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  await env.MESSAGES_DB.put(`bot:${orgId}`, botToken);
  await env.MESSAGES_DB.put(`bot_token_index:${botToken}`, orgId);
}

async function getBotToken(env: Env, orgId: string): Promise<string> {
  const token = await env.MESSAGES_DB.get(`bot:${orgId}`);
  return token ?? env.TELEGRAM_TOKEN;
}

async function getOrgIdByToken(env: Env, botToken: string): Promise<string | null> {
  const orgId = await env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  return orgId && orgId.length > 0 ? orgId : null;
}

async function deleteBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  await Promise.all([
    env.MESSAGES_DB.delete(`bot:${orgId}`),
    env.MESSAGES_DB.delete(`bot_token_index:${botToken}`),
  ]);
}

function normalizeBaseUrl(url: string): string {
  return url.replace(/\/$/, "");
}

function resolvePublicBaseUrl(request: Request, env: Env): string {
  const candidates = [env.PUBLIC_WEBHOOK_URL, env.WORKER_URL];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    if (!/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(trimmed)) {
      return normalizeBaseUrl(trimmed);
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const forwardedProto =
    request.headers.get("x-forwarded-proto") ||
    new URL(request.url).protocol.replace(":", "") ||
    "https";

  if (forwardedHost) {
    return normalizeBaseUrl(`${forwardedProto}://${forwardedHost}`);
  }

  return normalizeBaseUrl(new URL(request.url).origin);
}

// ─── KV Helpers ───────────────────────────────────────────────────────────────

function chatKey(orgId: string, chatId: string | number): string {
  return `chat:${orgId}:${chatId}`;
}

function knowledgeKey(orgId: string): string {
  return `__knowledge__:${orgId}`;
}

function knowledgeUpdatedKey(orgId: string): string {
  return `__knowledge_updated__:${orgId}`;
}

function lastUpdateKey(orgId: string): string {
  return `__last_update__:${orgId}`;
}

function indexKey(orgId: string): string {
  return `__index__:${orgId}`;
}

async function getIndex(env: Env, orgId: string): Promise<KVIndex> {
  const raw = await env.MESSAGES_DB.get(indexKey(orgId));
  return raw ? JSON.parse(raw) : { ids: [], counter: 0 };
}

async function saveIndex(env: Env, orgId: string, index: KVIndex): Promise<void> {
  await env.MESSAGES_DB.put(indexKey(orgId), JSON.stringify(index));
}

async function getChat(env: Env, orgId: string, chatId: string | number): Promise<Chat | null> {
  const raw = await env.MESSAGES_DB.get(chatKey(orgId, chatId));
  return raw ? JSON.parse(raw) : null;
}

async function saveChat(env: Env, chat: Chat): Promise<void> {
  await env.MESSAGES_DB.put(chatKey(chat.orgId, chat.chatId), JSON.stringify(chat), {
    expirationTtl: TTL_SECONDS,
  });
}

async function ensureChatIndex(env: Env, orgId: string, chatId: number): Promise<void> {
  const index = await getIndex(env, orgId);
  const id = String(chatId);
  if (!index.ids.includes(id)) {
    index.ids.push(id);
    if (index.ids.length > MAX_CHATS) index.ids.splice(0, index.ids.length - MAX_CHATS);
    await saveIndex(env, orgId, index);
  }
}

async function bumpLastUpdate(env: Env, orgId: string): Promise<void> {
  await env.MESSAGES_DB.put(lastUpdateKey(orgId), String(Date.now()));
}

async function listChats(env: Env, orgId: string): Promise<Chat[]> {
  const index = await getIndex(env, orgId);
  const loaded = await Promise.all(index.ids.map((id) => getChat(env, orgId, id)));
  const chats = loaded.filter((c): c is Chat => c !== null && c.orgId === orgId);
  chats.sort((a, b) => b.updatedAt - a.updatedAt);
  return chats;
}

async function loadOwnedChat(
  env: Env,
  auth: AuthContext,
  chatIdRaw: string | number
): Promise<Chat | { error: Response }> {
  const chatId = typeof chatIdRaw === "number" ? chatIdRaw : Number.parseInt(chatIdRaw, 10);
  if (!Number.isFinite(chatId)) {
    return { error: json({ error: "Invalid chatId" }, 400) };
  }
  const chat = await getChat(env, auth.orgId, chatId);
  // Defense in depth: KV key already encodes orgId, but verify the stored
  // record matches before mutating. 404 (not 403) prevents id enumeration
  // across tenants.
  if (!chat || chat.orgId !== auth.orgId) {
    return { error: json({ error: "Not found" }, 404) };
  }
  return chat;
}

function latestUserMessage(chat: Chat): ChatMessage | null {
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    if (chat.messages[i]?.role === "user") return chat.messages[i];
  }
  return null;
}

function responseTimeMs(chat: Chat): number | null {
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

// ─── AI ───────────────────────────────────────────────────────────────────────

interface AIResult {
  reply: string;
  category: string;
  priority: TicketPriority;
  confidence: number;
}

async function callAI(userText: string, apiKey: string, knowledge: string): Promise<AIResult> {
  const knowledgeBlock = knowledge.trim()
    ? `\n\n═══ БАЗА ЗНАНИЙ КОМПАНИИ ═══\n${knowledge.trim()}\n═══════════════════════════\n\nИспользуй ТОЛЬКО информацию из базы знаний выше для составления ответа клиенту. Если ответ на вопрос клиента не найден в базе знаний — честно сообщи, что уточнишь информацию и свяжешься позже.`
    : "";

  const systemPrompt = `Ты — помощник менеджера службы поддержки.${knowledgeBlock}

Проанализируй сообщение клиента и ответь СТРОГО в JSON-формате (без markdown, без пояснений):
{
  "reply": "<вежливый, краткий ответ клиенту на том же языке, что и сообщение, строго по базе знаний>",
  "category": "<одна из: Return|Shipping|Setup|Repair|Billing|Other>",
  "priority": "<одна из: P1|P2|P3>",
  "confidence": <число от 0 до 100>
}
P1 — срочно/критично, P2 — обычный, P3 — несрочный.`;

  try {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + apiKey.trim(),
        "Content-Type": "application/json",
        "HTTP-Referer": "https://kratko.ai",
        "X-Title": "KratkoAI",
      },
      body: JSON.stringify({
        model: "openrouter/free",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userText },
        ],
      }),
      // Hard cap so a stalled upstream cannot tie up the webhook handler past
      // Telegram's retry window.
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) return fallbackAI(userText);
    const raw = await res.text();
    if (raw.startsWith("<!DOCTYPE")) return fallbackAI(userText);

    const data = JSON.parse(raw);
    const content: string = data.choices?.[0]?.message?.content ?? "";
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed: unknown = JSON.parse(jsonMatch[0]);
      if (!isRecord(parsed)) return fallbackAI(userText);
      const priority: TicketPriority = isTicketPriority(parsed.priority) ? parsed.priority : "P2";
      return {
        reply: typeof parsed.reply === "string" ? parsed.reply : "Спасибо за обращение! Мы скоро свяжемся с вами.",
        category: typeof parsed.category === "string" ? parsed.category : "Other",
        priority,
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 75,
      };
    }
  } catch (e) {
    console.error("[AI] Error:", e);
  }

  return fallbackAI(userText);
}

function fallbackAI(text: string): AIResult {
  const lower = text.toLowerCase();
  const isUrgent = /срочн|urgent|broken|сломал|не работ|refund|возврат/.test(lower);
  return {
    reply: "Спасибо за обращение! Наш специалист свяжется с вами в ближайшее время.",
    category: "Other",
    priority: isUrgent ? "P1" : "P2",
    confidence: 40,
  };
}

// ─── 1. /webhook and /api/webhook ─────────────────────────────────────────────

// ─── Telegram update normalization ───────────────────────────────────────────

interface TelegramFrom {
  first_name?: string;
  last_name?: string;
  username?: string;
}

interface TelegramMessage {
  chat?: { id?: number };
  from?: TelegramFrom;
  text?: string;
  caption?: string;
}

interface TelegramUpdate {
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  channel_post?: TelegramMessage;
  callback_query?: { message?: TelegramMessage };
}

interface NormalizedUpdate {
  chatId: number;
  text: string;
  from: TelegramFrom;
  kind: "message" | "edited_message" | "channel_post";
}

function normalizeUpdate(update: TelegramUpdate): NormalizedUpdate | { skip: string } {
  if (update.callback_query) {
    return { skip: `callback_query (chat=${update.callback_query.message?.chat?.id ?? "?"})` };
  }

  let kind: NormalizedUpdate["kind"] | null = null;
  let msg: TelegramMessage | undefined;
  if (update.message) { msg = update.message; kind = "message"; }
  else if (update.edited_message) { msg = update.edited_message; kind = "edited_message"; }
  else if (update.channel_post) { msg = update.channel_post; kind = "channel_post"; }

  if (!msg || !kind) return { skip: "no_supported_payload" };
  const chatId = msg.chat?.id;
  if (typeof chatId !== "number" || !Number.isFinite(chatId)) return { skip: "no_chat_id" };

  const text = (typeof msg.text === "string" && msg.text.length > 0)
    ? msg.text
    : (typeof msg.caption === "string" && msg.caption.length > 0 ? msg.caption : "");
  if (!text) return { skip: `non_text (kind=${kind})` };

  return { chatId, text, from: msg.from ?? {}, kind };
}

async function handleWebhook(request: Request, env: Env): Promise<Response> {
  if (request.method === "GET" || request.method === "HEAD") {
    return plain("OK", 200, request);
  }

  if (request.method !== "POST") {
    return plain("Method Not Allowed", 405, request);
  }

  const url = new URL(request.url);
  const incomingToken = url.searchParams.get("token") ?? env.TELEGRAM_TOKEN;
  const orgId = await getOrgIdByToken(env, incomingToken);

  if (!orgId) {
    // No tenant binding — either an unknown token, or KV propagation hasn't
    // caught up after a fresh /api/bot/connect. Return 503 so Telegram retries
    // (it will succeed once `bot_token_index:<token>` becomes visible). This
    // is critical: returning "OK" here would orphan the message permanently.
    console.error(
      `[webhook] no tenant binding for token suffix=…${incomingToken.slice(-6)}; returning 503 for retry`
    );
    return plain("Service Unavailable", 503, request);
  }

  const rawBody = await request.text();
  if (!rawBody.trim()) {
    return plain("OK", 200, request);
  }

  let update: TelegramUpdate;
  try {
    update = JSON.parse(rawBody) as TelegramUpdate;
  } catch {
    return plain("Bad JSON", 400, request);
  }

  const normalized = normalizeUpdate(update);
  if ("skip" in normalized) {
    console.log(`[webhook] org=${orgId} skipped: ${normalized.skip}`);
    return plain("OK", 200, request);
  }
  const { chatId, text: userText, from, kind } = normalized;

  const senderName = [from.first_name, from.last_name].filter(Boolean).join(" ") || "Unknown";
  const senderUsername = from.username ?? "";

  const knowledge = (await env.MESSAGES_DB.get(knowledgeKey(orgId))) ?? "";
  const ai = await callAI(userText, env.OPENROUTER_API_KEY, knowledge);

  const now = Date.now();
  const existing = await getChat(env, orgId, chatId);

  const chat: Chat = existing ?? {
    id: String(chatId),
    chatId,
    orgId,
    senderName,
    senderUsername,
    status: "new",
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
  return plain("OK", 200, request);
}

// ─── 2. GET /api/history ──────────────────────────────────────────────────────
// ─── 2. GET /api/history ──────────────────────────────────────────────────────

function parsePositiveInt(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

async function handleHistory(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const url = new URL(request.url);
  const limit = Math.min(parsePositiveInt(url.searchParams.get("limit"), 500), 500);
  const since = parsePositiveInt(url.searchParams.get("since"), 0);
  const rawStatus = url.searchParams.get("status");
  const statusFilter: TicketStatus | null = isTicketStatus(rawStatus) ? rawStatus : null;
  const chatIdFilter = url.searchParams.get("chatId");

  let chats = await listChats(env, auth.orgId);
  if (since > 0) chats = chats.filter((c) => c.updatedAt > since);
  if (statusFilter) chats = chats.filter((c) => c.status === statusFilter);
  if (chatIdFilter) chats = chats.filter((c) => String(c.chatId) === chatIdFilter);

  const result = chats.slice(0, limit);
  return json({ chats: result, tickets: result, total: chats.length, limit });
}

// ─── 3. POST /api/send ────────────────────────────────────────────────────────

interface SendBody {
  chatId?: unknown;
  ticketId?: unknown;
  text: string;
}

const isSendBody = (v: unknown): v is SendBody => {
  if (!isRecord(v)) return false;
  if (typeof v.text !== "string" || v.text.trim().length === 0) return false;
  const id = v.chatId ?? v.ticketId;
  return typeof id === "number" || typeof id === "string";
};

interface TelegramSendResponse {
  ok: boolean;
  description?: string;
  result?: unknown;
}

async function handleSend(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, isSendBody);
  if (!body) return json({ error: "chatId и text обязательны" }, 400);

  const chatIdRaw = body.chatId ?? body.ticketId;
  const result = await loadOwnedChat(env, auth, chatIdRaw as string | number);
  if ("error" in result) return result.error;
  const chat = result;

  const trimmed = body.text.trim();
  const token = await getBotToken(env, auth.orgId);

  let tgData: TelegramSendResponse;
  try {
    const tgRes = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ chat_id: chat.chatId, text: trimmed }),
      signal: AbortSignal.timeout(15_000),
    });
    tgData = (await tgRes.json()) as TelegramSendResponse;
  } catch (error) {
    console.error("[send] Telegram fetch failed:", error);
    return json({ error: "Telegram upstream unavailable" }, 502);
  }

  if (!tgData.ok) {
    console.error("[send] Telegram error:", tgData.description);
    return json({ error: tgData.description ?? "Telegram error" }, 502);
  }

  const now = Date.now();
  chat.messages.push({ role: "manager", text: trimmed, timestamp: now });
  chat.status = "resolved";
  chat.updatedAt = now;

  await Promise.all([
    saveChat(env, chat),
    ensureChatIndex(env, auth.orgId, chat.chatId),
    bumpLastUpdate(env, auth.orgId),
  ]);

  return json({ ok: true, chat, ticket: chat });
}

// ─── 4. GET /api/stream ───────────────────────────────────────────────────────

async function handleStream(env: Env, auth: AuthContext): Promise<Response> {
  const raw = await env.MESSAGES_DB.get(lastUpdateKey(auth.orgId));
  const lastUpdate = parsePositiveInt(raw, 0);
  return json({ lastUpdate });
}

// ─── 5. GET /api/stats ────────────────────────────────────────────────────────

async function handleStats(env: Env, auth: AuthContext): Promise<Response> {
  const chats = await listChats(env, auth.orgId);
  const now = Date.now();
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const weekStart = now - 7 * 24 * 60 * 60 * 1000;
  const monthStart = now - 30 * 24 * 60 * 60 * 1000;

  const stats = {
    today: 0,
    week: 0,
    month: 0,
    total: chats.length,
    byStatus: { new: 0, processing: 0, resolved: 0, closed: 0, escalated: 0 } as Record<TicketStatus, number>,
    byCategory: {} as Record<string, number>,
    byPriority: { P1: 0, P2: 0, P3: 0 } as Record<TicketPriority, number>,
    slaRisk: [] as Array<{ id: string; minutesLeft: number; priority: TicketPriority }>,
    avgResponseTimeMinutes: 0,
    avgResponseTimeLabel: "—",
  };

  let responseTotalMs = 0;
  let responseCount = 0;

  for (const chat of chats) {
    if (chat.createdAt >= todayStart) stats.today++;
    if (chat.createdAt >= weekStart) stats.week++;
    if (chat.createdAt >= monthStart) stats.month++;

    stats.byStatus[chat.status]++;
    stats.byPriority[chat.priority]++;
    stats.byCategory[chat.category] = (stats.byCategory[chat.category] ?? 0) + 1;

    if (chat.status !== "resolved" && chat.status !== "closed") {
      const elapsedMin = (now - chat.updatedAt) / 60000;
      const minutesLeft = chat.slaMinutes - elapsedMin;
      if (minutesLeft < chat.slaMinutes * 0.25) {
        stats.slaRisk.push({ id: chat.id, minutesLeft: Math.round(minutesLeft), priority: chat.priority });
      }
    }

    const rt = responseTimeMs(chat);
    if (rt !== null && rt > 0) {
      responseTotalMs += rt;
      responseCount++;
    }
  }

  if (responseCount > 0) {
    const avgMs = responseTotalMs / responseCount;
    const avgMin = Math.round(avgMs / 60000);
    stats.avgResponseTimeMinutes = avgMin;
    if (avgMin < 60) {
      stats.avgResponseTimeLabel = avgMin + "m";
    } else {
      const h = Math.floor(avgMin / 60);
      const m = avgMin % 60;
      stats.avgResponseTimeLabel = m > 0 ? h + "h " + m + "m" : h + "h";
    }
  }

  return json(stats);
}

// ─── 6. POST /api/ticket/:id/status ──────────────────────────────────────────

interface UpdateStatusBody {
  status: TicketStatus;
}

const isUpdateStatusBody = (v: unknown): v is UpdateStatusBody =>
  isRecord(v) && isTicketStatus(v.status);

async function handleUpdateStatus(
  chatIdRaw: string,
  request: Request,
  env: Env,
  auth: AuthContext
): Promise<Response> {
  const body = await readJson(request, isUpdateStatusBody);
  if (!body) {
    return json(
      { error: `Статус должен быть одним из: ${TICKET_STATUSES.join(", ")}` },
      400
    );
  }

  const result = await loadOwnedChat(env, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  chat.status = body.status;
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(env, chat),
    ensureChatIndex(env, auth.orgId, chat.chatId),
    bumpLastUpdate(env, auth.orgId),
  ]);

  return json({ ok: true, chat, ticket: chat });
}

// ─── 7. POST /api/knowledge ───────────────────────────────────────────────────

interface KnowledgeBody {
  content: string;
}

const isKnowledgeBody = (v: unknown): v is KnowledgeBody =>
  isRecord(v) && typeof v.content === "string";

async function handleKnowledgeUpload(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, isKnowledgeBody);
  if (!body) return json({ error: "Invalid body" }, 400);

  const content = body.content;
  if (!content.trim()) return json({ error: "content не может быть пустым" }, 400);

  if (content.length > 200_000) {
    return json({ error: "Файл слишком большой. Максимум — 200 000 символов (~150 страниц)" }, 413);
  }

  const now = Date.now();
  await Promise.all([
    env.MESSAGES_DB.put(knowledgeKey(auth.orgId), content),
    env.MESSAGES_DB.put(knowledgeUpdatedKey(auth.orgId), String(now)),
  ]);

  console.log(`[knowledge] org=${auth.orgId} updated, size: ${content.length} chars`);
  return json({ ok: true, size: content.length, updatedAt: now });
}

// ─── 8. GET /api/knowledge ────────────────────────────────────────────────────

async function handleKnowledgeGet(env: Env, auth: AuthContext): Promise<Response> {
  const [content, updatedRaw] = await Promise.all([
    env.MESSAGES_DB.get(knowledgeKey(auth.orgId)),
    env.MESSAGES_DB.get(knowledgeUpdatedKey(auth.orgId)),
  ]);
  const updatedAt = parsePositiveInt(updatedRaw, 0);
  return json({
    content: content ?? "",
    size: content?.length ?? 0,
    updatedAt,
    hasKnowledge: !!content,
  });
}

// ─── 9. POST /api/bot/connect ─────────────────────────────────────────────────

interface BotConnectBody {
  botToken: string;
  webhookUrl?: string;
}

const isBotConnectBody = (v: unknown): v is BotConnectBody => {
  if (!isRecord(v)) return false;
  if (typeof v.botToken !== "string" || v.botToken.length === 0) return false;
  if (v.webhookUrl !== undefined && typeof v.webhookUrl !== "string") return false;
  return true;
};

interface TelegramBotInfo {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

interface TelegramApiResponse<T> {
  ok: boolean;
  description?: string;
  result?: T;
}

async function handleBotConnect(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const body = await readJson(request, isBotConnectBody);
  if (!body) return json({ error: "botToken обязателен" }, 400, request);

  const botToken = body.botToken;
  const customWebhookUrl = typeof body.webhookUrl === "string" ? body.webhookUrl.trim() : "";

  let checkData: TelegramApiResponse<TelegramBotInfo>;
  try {
    const check = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
      signal: AbortSignal.timeout(15_000),
    });
    checkData = (await check.json()) as TelegramApiResponse<TelegramBotInfo>;
  } catch (error) {
    console.error("[bot] getMe failed", error);
    return json({ error: "Не удалось проверить токен бота" }, 502, request);
  }
  if (!checkData.ok || !checkData.result) {
    return json({ error: "Неверный токен бота" }, 400, request);
  }

  const existingOwner = await env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  if (existingOwner && existingOwner !== auth.orgId) {
    return json(
      {
        error:
          `Этот botToken уже привязан к другой команде (${existingOwner}). ` +
          `Сначала отключите его там или используйте отдельный токен.`,
        ownerOrgId: existingOwner,
        connectedBot: checkData.result,
      },
      409,
      request
    );
  }

  const webhookBase = resolvePublicBaseUrl(request, env);
  const fallbackWebhookUrl = `${webhookBase}/api/webhook?token=${encodeURIComponent(botToken)}`;
  const webhookUrl = customWebhookUrl || fallbackWebhookUrl;

  // CRITICAL ORDER: persist the tenant binding BEFORE telling Telegram to push.
  // If we set the webhook first, Telegram can flush queued updates immediately
  // and `getOrgIdByToken` will read null → message orphaned. With this order,
  // the binding is durable before any update arrives.
  await saveBotToken(env, auth.orgId, botToken);

  let setWebhookFailed = false;
  let failureMessage = "network/error";
  try {
    const wh = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: webhookUrl,
        drop_pending_updates: false,
        allowed_updates: ["message", "edited_message", "channel_post", "callback_query"],
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const whData = (await wh.json()) as TelegramApiResponse<unknown>;
    if (!whData.ok) {
      setWebhookFailed = true;
      failureMessage = whData.description ?? "unknown";
    }
  } catch (error) {
    console.error("[bot] setWebhook failed", error);
    setWebhookFailed = true;
  }

  if (setWebhookFailed) {
    // Roll back the binding so a future retry / different team can claim the
    // token cleanly. Only roll back if WE were the new owner (existingOwner
    // was either null or already === auth.orgId, validated above).
    if (!existingOwner) {
      await deleteBotToken(env, auth.orgId, botToken).catch((err) =>
        console.error("[bot] rollback after setWebhook failure failed", err)
      );
    }
    return json(
      { error: "Не удалось установить webhook: " + failureMessage, webhookUrl },
      502,
      request
    );
  }

  console.log(`[bot] Connected org=${auth.orgId} bot=@${checkData.result.username ?? "?"}`);
  return json({ ok: true, bot: checkData.result, webhookUrl }, 200, request);
}

// ─── 10. POST /api/bot/disconnect ────────────────────────────────────────────
// ─── 10. POST /api/bot/disconnect ────────────────────────────────────────────

async function handleBotDisconnect(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const botToken = await env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  if (!botToken) return json({ error: "Бот не подключён" }, 404, request);

  const owner = await env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  if (owner && owner !== auth.orgId) {
    return json({ error: "Этот токен привязан к другой команде", ownerOrgId: owner }, 409, request);
  }

  try {
    await fetch(`https://api.telegram.org/bot${botToken}/deleteWebhook`, {
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[bot] deleteWebhook failed (proceeding):", error);
  }

  await Promise.all([
    env.MESSAGES_DB.delete(`bot:${auth.orgId}`),
    env.MESSAGES_DB.delete(`bot_token_index:${botToken}`),
  ]);

  console.log(`[bot] Disconnected org=${auth.orgId}`);
  return json({ ok: true }, 200, request);
}

// ─── 11. GET /api/bot/status ──────────────────────────────────────────────────

async function handleBotStatus(request: Request, env: Env, auth: AuthContext): Promise<Response> {
  const botToken = await env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  if (!botToken) return json({ connected: false }, 200, request);

  let checkData: TelegramApiResponse<TelegramBotInfo>;
  try {
    const check = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
      signal: AbortSignal.timeout(15_000),
    });
    checkData = (await check.json()) as TelegramApiResponse<TelegramBotInfo>;
  } catch (error) {
    console.error("[bot] status check failed", error);
    return json({ connected: false }, 200, request);
  }

  if (!checkData.ok) return json({ connected: false }, 200, request);
  return json({ connected: true, bot: checkData.result, orgId: auth.orgId }, 200, request);
}

// ─── Regenerate ───────────────────────────────────────────────────────────────

async function handleRegenerate(chatIdRaw: string, env: Env, auth: AuthContext): Promise<Response> {
  const result = await loadOwnedChat(env, auth, chatIdRaw);
  if ("error" in result) return result.error;
  const chat = result;

  const targetMessage = latestUserMessage(chat);
  if (!targetMessage) {
    return json({ error: "В чате нет пользовательских сообщений для регенерации" }, 400);
  }

  const knowledge = (await env.MESSAGES_DB.get(knowledgeKey(auth.orgId))) ?? "";
  const ai = await callAI(targetMessage.text, env.OPENROUTER_API_KEY, knowledge);

  targetMessage.aiSuggestion = ai.reply;
  targetMessage.aiConfidence = ai.confidence;
  chat.priority = ai.priority;
  chat.category = ai.category;
  chat.slaMinutes = SLA_MAP[ai.priority];
  chat.updatedAt = Date.now();

  await Promise.all([
    saveChat(env, chat),
    bumpLastUpdate(env, auth.orgId),
  ]);

  return json({ ok: true, chat, ticket: chat });
}

// ─── Router ───────────────────────────────────────────────────────────────────

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    if (method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request) });
    }

    if ((path === "/webhook" || path === "/api/webhook" || path.startsWith("/api/webhook/")) && (method === "GET" || method === "HEAD" || method === "POST")) {
      return handleWebhook(request, env);
    }

    if (path.startsWith("/api/")) {
      const auth = await authenticate(request, env);
      if (!auth) return json({ error: "Unauthorized" }, 401);

      if (path === "/api/history" && method === "GET") return handleHistory(request, env, auth);
      if (path === "/api/send" && method === "POST") return handleSend(request, env, auth);
      if (path === "/api/stream" && method === "GET") return handleStream(env, auth);
      if (path === "/api/stats" && method === "GET") return handleStats(env, auth);
      if (path === "/api/knowledge" && method === "POST") return handleKnowledgeUpload(request, env, auth);
      if (path === "/api/knowledge" && method === "GET") return handleKnowledgeGet(env, auth);
      if (path === "/api/bot/connect" && method === "POST") return handleBotConnect(request, env, auth);
      if (path === "/api/bot/disconnect" && method === "POST") return handleBotDisconnect(request, env, auth);
      if (path === "/api/bot/status" && method === "GET") return handleBotStatus(request, env, auth);

      const statusMatch = path.match(/^\/api\/(?:ticket|chat)\/([^/]+)\/status$/);
      if (statusMatch && method === "POST") return handleUpdateStatus(statusMatch[1], request, env, auth);

      const regenMatch = path.match(/^\/api\/(?:ticket|chat)\/([^/]+)\/regenerate$/);
      if (regenMatch && method === "POST") return handleRegenerate(regenMatch[1], env, auth);
    }

    return new Response("Not Found", { status: 404 });
  },
};
