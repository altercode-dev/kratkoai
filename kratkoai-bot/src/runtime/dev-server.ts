import { serve } from "@hono/node-server";
import { WebSocketServer, type WebSocket } from "ws";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

import { createApp } from "../app";
import type { Container } from "../container";
import type { SqlClient, SqlResult } from "../adapters/postgres/client";
import { applyMigrations, readMigrations } from "./migrate";

import { PgOrganizationRepository } from "../adapters/postgres/pg-organization-repository";
import { PgChatRepository } from "../adapters/postgres/pg-chat-repository";
import { PgKnowledgeRepository } from "../adapters/postgres/pg-knowledge-repository";
import { PgBotRepository } from "../adapters/postgres/pg-bot-repository";
import { PgSettingsRepository } from "../adapters/postgres/pg-settings-repository";
import { PgGdprRepository } from "../adapters/postgres/pg-gdpr-repository";

import { MemoryRedis } from "../adapters/memory/memory-redis";
import { RedisCache } from "../adapters/redis/redis-cache";
import { RedisRateLimiter } from "../adapters/redis/redis-rate-limiter";
import { RedisRealtimeBroadcaster, RoomRegistry } from "../adapters/redis/redis-realtime";
import { DevIdentityProvider, StubLlm, DEV_ORG_ID } from "../adapters/memory/dev-identity";

import { createLogger } from "../utils/logger";

/**
 * Local development server.
 *
 * Runs the real application — the real routes, services, repositories and
 * SQL — against in-process substitutes for the managed services, so the whole
 * thing can be exercised on a laptop without Docker or a Yandex Cloud
 * account.
 *
 * What is real here: every route, the PostgreSQL schema and queries (PGlite
 * is PostgreSQL compiled to WASM), the realtime fan-out, rate limiting.
 *
 * What is NOT real: authentication is bypassed, the LLM is canned, and there
 * is no vector store or queue. Nothing observed here says anything about
 * whether the Yandex adapters work — those have never contacted a real
 * service.
 */

const logger = createLogger();
const PORT = Number(process.env.PORT ?? 8080);

/** PGlite-backed SqlClient. Same interface the pg pool implements. */
class PgliteDevClient implements SqlClient {
  constructor(private db: PGlite) {}

  async query<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<SqlResult<T>> {
    const result = await this.db.query(text, params as never[]);
    return { rows: result.rows as T[], rowCount: result.affectedRows ?? result.rows.length };
  }

  async exec(sql: string): Promise<void> {
    await this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T> {
    await this.db.exec("BEGIN");
    try {
      const result = await fn(this);
      await this.db.exec("COMMIT");
      return result;
    } catch (error) {
      await this.db.exec("ROLLBACK").catch(() => {});
      throw error;
    }
  }
}

async function seed(sql: SqlClient): Promise<void> {
  const organizations = new PgOrganizationRepository(sql);
  const chats = new PgChatRepository(sql, organizations);
  const knowledge = new PgKnowledgeRepository(sql, organizations);
  const bots = new PgBotRepository(sql, organizations);

  // Lets the webhook resolve a tenant, so the full inbound pipeline can be
  // exercised with curl.
  await bots.save(DEV_ORG_ID, "dev-telegram-token", "kratkoai_dev_bot");

  await knowledge.upsert(
    DEV_ORG_ID,
    [
      "Возврат товара: принимаем в течение 14 дней с момента получения.",
      "Доставка по Москве — 1–2 дня, по России — 3–7 дней.",
      "Оплата: карты МИР, Visa, Mastercard, СБП.",
    ].join("\n"),
  );

  const now = Date.now();
  const samples = [
    { id: "1001", chatId: 1001, name: "Иван Петров", user: "ivan_p", text: "Здравствуйте! Где мой заказ №4821?", status: "new" as const, priority: "P2" as const, category: "Shipping", ago: 4 },
    { id: "1002", chatId: 1002, name: "Мария Соколова", user: "m_sokolova", text: "Хочу оформить возврат, товар не подошёл по размеру.", status: "processing" as const, priority: "P2" as const, category: "Return", ago: 26 },
    { id: "1003", chatId: 1003, name: "Алексей Смирнов", user: "alexey", text: "СРОЧНО! Оплата прошла дважды, верните деньги!", status: "new" as const, priority: "P1" as const, category: "Billing", ago: 8 },
    { id: "1004", chatId: 1004, name: "Ольга Кузнецова", user: "olga_k", text: "Спасибо, всё получила!", status: "resolved" as const, priority: "P3" as const, category: "Other", ago: 180 },
  ];

  for (const s of samples) {
    const created = now - s.ago * 60_000;
    await chats.upsertChat({
      id: s.id,
      chatId: s.chatId,
      orgId: DEV_ORG_ID,
      senderName: s.name,
      senderUsername: s.user,
      status: s.status,
      priority: s.priority,
      category: s.category,
      slaMinutes: s.priority === "P1" ? 60 : s.priority === "P2" ? 240 : 1440,
      createdAt: created,
      updatedAt: created,
      messages: [
        {
          role: "user",
          text: s.text,
          timestamp: created,
          aiSuggestion: "Спасибо за обращение! Уточняю информацию и вернусь с ответом.",
          aiConfidence: 84,
        },
        ...(s.status === "resolved"
          ? [{ role: "manager" as const, text: "Рады помочь! Хорошего дня.", timestamp: created + 120_000 }]
          : []),
      ],
    });
  }
}

export async function startDevServer(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    // This server bypasses authentication. Refusing outright is the only
    // safe behaviour; a warning would eventually be ignored.
    throw new Error("dev-server must never run with NODE_ENV=production");
  }

  // Relative to the package root rather than this file: the dev entry runs
  // as a bundle from dist/, so a path relative to the source tree is wrong.
  const migrationsDir = process.env.MIGRATIONS_DIR ?? join(process.cwd(), "migrations-postgres");

  logger.info("Starting in-process PostgreSQL (PGlite)");
  const sql = new PgliteDevClient(await PGlite.create());
  await applyMigrations(sql, readMigrations(migrationsDir), (m) => logger.info(m));

  logger.info("Seeding demo data");
  await seed(sql);

  const redis = new MemoryRedis();
  const organizations = new PgOrganizationRepository(sql);

  const services: Container = {
    config: {
      telegramToken: process.env.TELEGRAM_TOKEN ?? "dev-telegram-token",
      encryptionKey: undefined,
      webhookSecret: "dev-webhook-secret",
      publicWebhookUrl: `http://localhost:${PORT}`,
      environment: "development",
    },
    cache: new RedisCache(redis),
    identity: new DevIdentityProvider(),

    organizations,
    chats: new PgChatRepository(sql, organizations),
    knowledge: new PgKnowledgeRepository(sql, organizations),
    bots: new PgBotRepository(sql, organizations),
    settings: new PgSettingsRepository(sql, organizations),
    gdpr: new PgGdprRepository(sql),

    // No vector store locally: RAG falls back to the stored knowledge base,
    // which is the same path the webhook takes when retrieval misses.
    vectors: null,
    embeddings: null,

    llm: { workersAi: new StubLlm(), openRouter: null },

    // No queue locally; the webhook processes inline as it does today.
    queue: null,
    rateLimiter: new RedisRateLimiter(redis, { limit: 1000, periodSeconds: 60 }),

    realtime: new RedisRealtimeBroadcaster(redis),
    realtimeUpgrade: null,
  };

  const rooms = new RoomRegistry(redis);

  // ALLOWED_ORIGINS lets a temporary tunnel origin be added when the demo is
  // shown to someone who is not sitting at this machine.
  const extraOrigins = (process.env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  const app = createApp({
    resolveServices: () => services,
    allowedOrigins: ["http://localhost:3000", "http://localhost:3001", ...extraOrigins],
  });

  if (extraOrigins.length > 0) {
    logger.info("Additional CORS origins allowed", { origins: extraOrigins });
  }

  const server = serve({ fetch: app.fetch, port: PORT }, () => {
    logger.info("Dev API ready", { url: `http://localhost:${PORT}` });
    console.log(`
  ┌────────────────────────────────────────────────────────┐
  │  KratkoAI — local development                          │
  │                                                        │
  │  API        http://localhost:${String(PORT).padEnd(25)}│
  │  Health     http://localhost:${PORT}/health${" ".repeat(Math.max(0, 18 - String(PORT).length))}│
  │                                                        │
  │  PostgreSQL   in-process (PGlite), real schema         │
  │  Redis        in-memory                                │
  │  Auth         BYPASSED — any token is accepted         │
  │  LLM          canned responses, no Yandex Cloud        │
  └────────────────────────────────────────────────────────┘
`);
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    const url = new URL(request.url ?? "/", "http://localhost");
    if (url.pathname !== "/api/stream/ws") {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
      const roomId = `org:${DEV_ORG_ID}`;
      void rooms.join(roomId, ws);
      ws.on("close", () => void rooms.leave(roomId, ws));
    });
  });
}

export { readFileSync };
