/**
 * Composition root.
 *
 * This is the only module allowed to read Cloudflare bindings off `Env` and
 * turn them into ports. Routes, services and queue consumers receive a
 * Container and never see a binding.
 *
 * Nullability here mirrors what the runtime actually guarantees, not what
 * `Env` declares. Several bindings are typed as required but are guarded with
 * `if (env.DB)` throughout the codebase, so they are exposed as nullable and
 * callers keep their existing guards. Tightening that is a migration decision,
 * not a refactor decision.
 */

import { Env } from "./types/env";
import type {
  CachePort,
  IdentityProvider,
  ChatRepository,
  KnowledgeRepository,
  BotRepository,
  GdprRepository,
  SettingsRepository,
  OrganizationRepository,
  VectorStore,
  LlmProvider,
  EmbeddingProvider,
  TaskQueue,
  RateLimiter,
  RealtimeBroadcaster,
  RealtimeUpgradeHandler,
} from "./ports";

import { KvCache } from "./adapters/cloudflare/kv-cache";
import { ClerkIdentityProvider } from "./adapters/cloudflare/clerk-identity";
import { D1ChatRepository } from "./adapters/cloudflare/d1-chat-repository";
import { D1KnowledgeRepository } from "./adapters/cloudflare/d1-knowledge-repository";
import { D1BotRepository } from "./adapters/cloudflare/d1-bot-repository";
import { D1GdprRepository } from "./adapters/cloudflare/d1-gdpr-repository";
import { D1SettingsRepository } from "./adapters/cloudflare/d1-settings-repository";
import { D1OrganizationRepository } from "./adapters/cloudflare/d1-organization-repository";
import { VectorizeStore } from "./adapters/cloudflare/vectorize-store";
import { WorkersAiLlm, WorkersAiEmbeddings } from "./adapters/cloudflare/workers-ai";
import { OpenRouterLlm } from "./adapters/cloudflare/openrouter-llm";
import { CloudflareTaskQueue } from "./adapters/cloudflare/cf-queue";
import { CloudflareRateLimiter } from "./adapters/cloudflare/cf-rate-limiter";
import { DurableObjectRealtime } from "./adapters/cloudflare/durable-object-realtime";

/**
 * Plain configuration values the application needs.
 *
 * These live on the container alongside the ports so that handlers never read
 * `c.env` at all. On Workers `c.env` is the bindings object; under
 * @hono/node-server it is the raw Node request and response, so any route
 * reaching for `c.env.TELEGRAM_TOKEN` would silently get undefined.
 */
export interface RuntimeConfig {
  telegramToken: string;
  encryptionKey?: string;
  webhookSecret?: string;
  publicWebhookUrl?: string;
  workerUrl?: string;
  environment: string;
}

export interface Container {
  config: RuntimeConfig;
  cache: CachePort;
  identity: IdentityProvider;

  chats: ChatRepository | null;
  knowledge: KnowledgeRepository | null;
  bots: BotRepository | null;
  gdpr: GdprRepository | null;
  settings: SettingsRepository | null;
  organizations: OrganizationRepository | null;

  vectors: VectorStore | null;
  embeddings: EmbeddingProvider | null;

  /**
   * Named rather than ordered, because routing between them depends on
   * message complexity rather than on one being a plain fallback for the
   * other. The Yandex phase replaces both fields and the routing together.
   */
  llm: {
    workersAi: LlmProvider | null;
    openRouter: LlmProvider | null;
  };

  queue: TaskQueue | null;
  rateLimiter: RateLimiter | null;

  realtime: RealtimeBroadcaster | null;
  /**
   * Only set where the HTTP handler itself completes the WebSocket upgrade.
   * On Node the upgrade is handled by the server, so this stays null and the
   * route reports the endpoint as unavailable.
   */
  realtimeUpgrade: RealtimeUpgradeHandler | null;
}

export function createContainer(env: Env): Container {
  const db = env.DB ?? null;
  const ai = env.AI ?? null;
  // One instance serves both realtime roles on Cloudflare.
  const chatRoom = env.CHAT_ROOM ? new DurableObjectRealtime(env.CHAT_ROOM) : null;
  // Every other repository depends on this one to establish the parent row.
  const organizations = db ? new D1OrganizationRepository(db) : null;

  return {
    config: {
      telegramToken: env.TELEGRAM_TOKEN,
      encryptionKey: env.ENCRYPTION_KEY,
      webhookSecret: env.WEBHOOK_SECRET,
      publicWebhookUrl: env.PUBLIC_WEBHOOK_URL,
      workerUrl: env.WORKER_URL,
      environment: env.ENVIRONMENT ?? "production",
    },
    cache: new KvCache(env.MESSAGES_DB),
    identity: new ClerkIdentityProvider(env.CLERK_ISSUER, env.CLERK_JWKS_URL),

    chats: db && organizations ? new D1ChatRepository(db, organizations) : null,
    knowledge: db && organizations ? new D1KnowledgeRepository(db, organizations) : null,
    bots: db && organizations ? new D1BotRepository(db, organizations) : null,
    gdpr: db ? new D1GdprRepository(db) : null,
    settings: db && organizations ? new D1SettingsRepository(db, organizations) : null,
    organizations,

    vectors: env.VECTORIZE ? new VectorizeStore(env.VECTORIZE) : null,
    embeddings: ai ? new WorkersAiEmbeddings(ai) : null,

    llm: {
      workersAi: ai ? new WorkersAiLlm(ai) : null,
      openRouter: env.OPENROUTER_API_KEY ? new OpenRouterLlm(env.OPENROUTER_API_KEY) : null,
    },

    queue: env.AI_QUEUE ? new CloudflareTaskQueue(env.AI_QUEUE) : null,
    rateLimiter: env.RATE_LIMITER ? new CloudflareRateLimiter(env.RATE_LIMITER) : null,
    realtime: chatRoom,
    realtimeUpgrade: chatRoom,
  };
}
