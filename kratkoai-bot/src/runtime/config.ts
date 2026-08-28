import { z } from "zod";

/**
 * Environment configuration for the Node runtime.
 *
 * Validated once at startup and failing loudly, because the alternative is a
 * container that boots healthy and then throws on the first request that
 * happens to need the missing value.
 */

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(8080),
  ENVIRONMENT: z.string().default("production"),

  DATABASE_URL: z.string().min(1),
  DATABASE_CA_CERT: z.string().optional(),
  DATABASE_POOL_MAX: z.coerce.number().int().positive().default(10),

  REDIS_HOST: z.string().min(1),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_TLS: z.enum(["true", "false"]).default("false"),

  YANDEX_FOLDER_ID: z.string().min(1),
  YANDEX_API_KEY: z.string().min(1),
  YANDEX_GPT_MODEL: z.string().default("yandexgpt-lite"),

  QDRANT_URL: z.string().url(),
  QDRANT_API_KEY: z.string().optional(),
  QDRANT_COLLECTION: z.string().default("knowledge-base"),

  // Optional. Without a queue the webhook does its AI work inline, which is
  // fine at pilot volume and is what a single-VPS deployment does. Supply all
  // three to enable asynchronous processing.
  YMQ_QUEUE_URL: z.string().url().optional(),
  YMQ_ACCESS_KEY_ID: z.string().optional(),
  YMQ_SECRET_ACCESS_KEY: z.string().optional(),

  KEYCLOAK_URL: z.string().url(),
  // Where this service reaches Keycloak, when that differs from the public
  // URL — a container name or internal load balancer. The issuer is still
  // validated against KEYCLOAK_URL.
  KEYCLOAK_INTERNAL_URL: z.string().url().optional(),
  KEYCLOAK_REALM: z.string().min(1),
  KEYCLOAK_AUDIENCE: z.string().optional(),
  KEYCLOAK_ORG_CLAIM: z.string().optional(),

  TELEGRAM_TOKEN: z.string().min(1),
  ENCRYPTION_KEY: z.string().optional(),
  WEBHOOK_SECRET: z.string().optional(),
  PUBLIC_WEBHOOK_URL: z.string().optional(),

  RATE_LIMIT: z.coerce.number().int().positive().default(100),
  RATE_LIMIT_PERIOD_SECONDS: z.coerce.number().int().positive().default(60),

  /** How often retention runs. Replaces the Cloudflare cron trigger. */
  RETENTION_INTERVAL_MINUTES: z.coerce.number().int().positive().default(60),

  /** Comma-separated list of browser origins allowed to call the API. */
  ALLOWED_ORIGINS: z.string().default(""),
});

export type RawConfig = z.infer<typeof schema>;

export interface NodeConfig {
  port: number;
  environment: string;
  postgres: { connectionString: string; caCert?: string; poolMax: number };
  redis: { host: string; port: number; password?: string; tls: boolean };
  yandexGpt: { folderId: string; apiKey: string; model: string };
  qdrant: { url: string; apiKey?: string; collection: string };
  /** Null when no queue is configured; the webhook then processes inline. */
  ymq: { queueUrl: string; accessKeyId: string; secretAccessKey: string } | null;
  keycloak: {
    baseUrl: string;
    internalUrl?: string;
    realm: string;
    audience?: string;
    orgClaim?: string;
  };
  telegramToken: string;
  encryptionKey?: string;
  webhookSecret?: string;
  publicWebhookUrl?: string;
  rateLimit: { limit: number; periodSeconds: number };
  retentionIntervalMs: number;
  allowedOrigins: string[];
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): NodeConfig {
  const parsed = schema.safeParse(env);

  if (!parsed.success) {
    const problems = parsed.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid configuration:\n${problems}`);
  }

  const c = parsed.data;

  return {
    port: c.PORT,
    environment: c.ENVIRONMENT,
    postgres: {
      connectionString: c.DATABASE_URL,
      caCert: c.DATABASE_CA_CERT,
      poolMax: c.DATABASE_POOL_MAX,
    },
    redis: {
      host: c.REDIS_HOST,
      port: c.REDIS_PORT,
      password: c.REDIS_PASSWORD,
      tls: c.REDIS_TLS === "true",
    },
    yandexGpt: {
      folderId: c.YANDEX_FOLDER_ID,
      apiKey: c.YANDEX_API_KEY,
      model: c.YANDEX_GPT_MODEL,
    },
    qdrant: {
      url: c.QDRANT_URL,
      apiKey: c.QDRANT_API_KEY,
      collection: c.QDRANT_COLLECTION,
    },
    // All three or none: a half-configured queue would fail on first use
    // rather than at start-up, which is the wrong time to find out.
    ymq:
      c.YMQ_QUEUE_URL && c.YMQ_ACCESS_KEY_ID && c.YMQ_SECRET_ACCESS_KEY
        ? {
            queueUrl: c.YMQ_QUEUE_URL,
            accessKeyId: c.YMQ_ACCESS_KEY_ID,
            secretAccessKey: c.YMQ_SECRET_ACCESS_KEY,
          }
        : null,
    keycloak: {
      baseUrl: c.KEYCLOAK_URL,
      internalUrl: c.KEYCLOAK_INTERNAL_URL,
      realm: c.KEYCLOAK_REALM,
      audience: c.KEYCLOAK_AUDIENCE,
      orgClaim: c.KEYCLOAK_ORG_CLAIM,
    },
    telegramToken: c.TELEGRAM_TOKEN,
    encryptionKey: c.ENCRYPTION_KEY,
    webhookSecret: c.WEBHOOK_SECRET,
    publicWebhookUrl: c.PUBLIC_WEBHOOK_URL,
    rateLimit: { limit: c.RATE_LIMIT, periodSeconds: c.RATE_LIMIT_PERIOD_SECONDS },
    retentionIntervalMs: c.RETENTION_INTERVAL_MINUTES * 60_000,
    allowedOrigins: c.ALLOWED_ORIGINS.split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  };
}
