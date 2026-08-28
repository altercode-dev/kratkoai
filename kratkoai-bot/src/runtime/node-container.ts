import type { Container } from "../container";
import type { NodeConfig } from "./config";

import { PgClient } from "../adapters/postgres/pg-client";
import { PgOrganizationRepository } from "../adapters/postgres/pg-organization-repository";
import { PgChatRepository } from "../adapters/postgres/pg-chat-repository";
import { PgKnowledgeRepository } from "../adapters/postgres/pg-knowledge-repository";
import { PgBotRepository } from "../adapters/postgres/pg-bot-repository";
import { PgSettingsRepository } from "../adapters/postgres/pg-settings-repository";
import { PgGdprRepository } from "../adapters/postgres/pg-gdpr-repository";

import { IoRedisClient } from "../adapters/redis/ioredis-client";
import { IoRedisPubSub } from "../adapters/redis/ioredis-pubsub";
import { RedisCache } from "../adapters/redis/redis-cache";
import { RedisRateLimiter } from "../adapters/redis/redis-rate-limiter";
import { RedisRealtimeBroadcaster, RoomRegistry } from "../adapters/redis/redis-realtime";

import { YandexGptLlm, YandexEmbeddings } from "../adapters/yandex/yandex-gpt";
import { QdrantStore } from "../adapters/qdrant/qdrant-store";
import { YmqTaskQueue, YmqTaskConsumer, createYmqClient } from "../adapters/yandex/ymq-task-queue";
import { KeycloakIdentityProvider } from "../adapters/keycloak/keycloak-identity";

/**
 * Composition root for the Node runtime — the Yandex Cloud counterpart to
 * createContainer() in container.ts.
 *
 * Unlike the Cloudflare container, this one owns long-lived connections
 * (PostgreSQL pool, two Redis connections) and is therefore built once at
 * startup and reused, not constructed per request.
 */
export interface NodeRuntime {
  services: Container;
  /** Sockets held by this replica, bridged to Redis pub/sub. */
  rooms: RoomRegistry;
  /**
   * Pull-based consumer replacing the Cloudflare queue() handler.
   * Null when no queue is configured.
   */
  consumer: YmqTaskConsumer | null;
  /** Provisions the Qdrant collection to match the embedding width. */
  prepare(): Promise<void>;
  close(): Promise<void>;
}

export function createNodeRuntime(config: NodeConfig): NodeRuntime {
  const sql = new PgClient({
    connectionString: config.postgres.connectionString,
    max: config.postgres.poolMax,
    // Yandex Managed PostgreSQL presents a certificate from its own CA.
    ssl: config.postgres.caCert ? { ca: config.postgres.caCert } : undefined,
  });

  const redisOptions = {
    host: config.redis.host,
    port: config.redis.port,
    password: config.redis.password,
    ...(config.redis.tls ? { tls: {} } : {}),
  };

  const redis = new IoRedisClient(redisOptions);
  const pubsub = new IoRedisPubSub(redisOptions);

  const organizations = new PgOrganizationRepository(sql);
  const embeddings = new YandexEmbeddings(config.yandexGpt);
  const vectors = new QdrantStore(config.qdrant);

  const sqsClient = config.ymq ? createYmqClient(config.ymq) : null;

  const services: Container = {
    config: {
      telegramToken: config.telegramToken,
      encryptionKey: config.encryptionKey,
      webhookSecret: config.webhookSecret,
      publicWebhookUrl: config.publicWebhookUrl,
      environment: config.environment,
    },

    cache: new RedisCache(redis),
    identity: new KeycloakIdentityProvider(config.keycloak),

    organizations,
    chats: new PgChatRepository(sql, organizations),
    knowledge: new PgKnowledgeRepository(sql, organizations),
    bots: new PgBotRepository(sql, organizations),
    settings: new PgSettingsRepository(sql, organizations),
    gdpr: new PgGdprRepository(sql),

    vectors,
    embeddings,

    // Both slots hold YandexGPT. The names are inherited from the Cloudflare
    // routing in services/ai.ts, which picks a provider by message
    // complexity; with one in-region provider both choices resolve to it.
    // Nothing crosses the border any more.
    llm: {
      workersAi: new YandexGptLlm(config.yandexGpt),
      openRouter: null,
    },

    // Null at pilot scale: the webhook then does its AI work inline rather
    // than enqueuing it.
    queue: sqsClient && config.ymq ? new YmqTaskQueue(sqsClient, config.ymq.queueUrl) : null,
    rateLimiter: new RedisRateLimiter(redis, {
      limit: config.rateLimit.limit,
      periodSeconds: config.rateLimit.periodSeconds,
    }),

    realtime: new RedisRealtimeBroadcaster(pubsub),
    // The HTTP server handles WebSocket upgrades directly on Node, so the
    // route-level upgrade handler has no implementation here.
    realtimeUpgrade: null,
  };

  return {
    services,
    rooms: new RoomRegistry(pubsub),
    consumer: sqsClient && config.ymq ? new YmqTaskConsumer(sqsClient, config.ymq.queueUrl) : null,

    async prepare() {
      // Vector width must match the embedding model. Yandex returns 256,
      // where bge-base returned 768, so an index built on Cloudflare cannot
      // be reused and the knowledge base must be re-ingested from source.
      //
      // Retried because Qdrant accepts connections a little after its
      // container starts, and an orchestrator restarting the API on a race
      // is noise. Failing after the retries is deliberate: a silently
      // missing vector store degrades answer quality invisibly, which is
      // exactly the failure mode this migration exists to remove.
      const attempts = 10;
      for (let attempt = 1; attempt <= attempts; attempt++) {
        try {
          await vectors.ensureCollection({ dimensions: embeddings.dimensions });
          return;
        } catch (error) {
          if (attempt === attempts) throw error;
          await new Promise((resolve) => setTimeout(resolve, Math.min(attempt * 1000, 5000)));
        }
      }
    },

    async close() {
      await Promise.allSettled([sql.close(), redis.close(), pubsub.close()]);
    },
  };
}
