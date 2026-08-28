import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/runtime/config";

const REQUIRED = {
  DATABASE_URL: "postgres://user:pass@host:6432/kratkoai",
  REDIS_HOST: "redis.internal",
  YANDEX_FOLDER_ID: "b1gfolder",
  YANDEX_API_KEY: "api-key",
  QDRANT_URL: "https://qdrant.internal:6333",
  KEYCLOAK_URL: "https://auth.kratko.ai",
  KEYCLOAK_REALM: "kratkoai",
  TELEGRAM_TOKEN: "123:abc",
};

const QUEUE = {
  YMQ_QUEUE_URL: "https://message-queue.api.cloud.yandex.net/b1g/queue",
  YMQ_ACCESS_KEY_ID: "access",
  YMQ_SECRET_ACCESS_KEY: "secret",
};

describe("loadConfig", () => {
  it("accepts a complete environment", () => {
    const config = loadConfig(REQUIRED);

    expect(config.postgres.connectionString).toBe(REQUIRED.DATABASE_URL);
    expect(config.redis.host).toBe("redis.internal");
    expect(config.keycloak.realm).toBe("kratkoai");
    expect(config.telegramToken).toBe("123:abc");
  });

  it("names every missing variable at once", () => {
    // A container that starts and then fails on the first request that needs
    // a missing value is far worse than one that refuses to start.
    try {
      loadConfig({});
      throw new Error("expected loadConfig to throw");
    } catch (error) {
      const message = String(error);
      expect(message).toContain("DATABASE_URL");
      expect(message).toContain("REDIS_HOST");
      expect(message).toContain("KEYCLOAK_REALM");
      expect(message).toContain("TELEGRAM_TOKEN");
    }
  });

  it("rejects a malformed URL rather than failing at first use", () => {
    expect(() => loadConfig({ ...REQUIRED, QDRANT_URL: "qdrant.internal" })).toThrow(/QDRANT_URL/);
  });

  it("applies defaults for optional settings", () => {
    const config = loadConfig(REQUIRED);

    expect(config.port).toBe(8080);
    expect(config.environment).toBe("production");
    expect(config.redis.port).toBe(6379);
    expect(config.redis.tls).toBe(false);
    // Matches the Cloudflare rate limiting binding it replaces.
    expect(config.rateLimit).toEqual({ limit: 100, periodSeconds: 60 });
    expect(config.qdrant.collection).toBe("knowledge-base");
    expect(config.yandexGpt.model).toBe("yandexgpt-lite");
  });

  it("coerces numeric variables from strings", () => {
    const config = loadConfig({ ...REQUIRED, PORT: "3000", REDIS_PORT: "6380" });

    expect(config.port).toBe(3000);
    expect(config.redis.port).toBe(6380);
  });

  it("rejects a non-numeric port", () => {
    expect(() => loadConfig({ ...REQUIRED, PORT: "eighty" })).toThrow(/PORT/);
  });

  it("reads TLS as a flag, not as truthiness", () => {
    expect(loadConfig({ ...REQUIRED, REDIS_TLS: "true" }).redis.tls).toBe(true);
    expect(loadConfig({ ...REQUIRED, REDIS_TLS: "false" }).redis.tls).toBe(false);
    // Anything else is a typo, and silently defaulting to plaintext against a
    // managed Redis would be a quiet downgrade.
    expect(() => loadConfig({ ...REQUIRED, REDIS_TLS: "yes" })).toThrow(/REDIS_TLS/);
  });

  it("converts the retention interval to milliseconds", () => {
    expect(loadConfig({ ...REQUIRED, RETENTION_INTERVAL_MINUTES: "30" }).retentionIntervalMs)
      .toBe(30 * 60_000);
  });

  it("parses allowed origins into a trimmed list", () => {
    const config = loadConfig({
      ...REQUIRED,
      ALLOWED_ORIGINS: "https://app.kratko.ai, https://kratko.ai ,",
    });

    expect(config.allowedOrigins).toEqual(["https://app.kratko.ai", "https://kratko.ai"]);
  });

  it("defaults allowed origins to empty", () => {
    expect(loadConfig(REQUIRED).allowedOrigins).toEqual([]);
  });

  describe("optional queue", () => {
    it("starts without one, so a single-server pilot needs no YMQ", () => {
      // Without a queue the webhook does its AI work inline, which is the
      // right trade at pilot volume.
      expect(loadConfig(REQUIRED).ymq).toBeNull();
    });

    it("configures the queue when all three values are present", () => {
      const config = loadConfig({ ...REQUIRED, ...QUEUE });
      expect(config.ymq).toEqual({
        queueUrl: QUEUE.YMQ_QUEUE_URL,
        accessKeyId: QUEUE.YMQ_ACCESS_KEY_ID,
        secretAccessKey: QUEUE.YMQ_SECRET_ACCESS_KEY,
      });
    });

    it("treats a partially configured queue as absent", () => {
      // All three or none. Half a queue would fail on first use rather than
      // at start-up, which is the wrong moment to discover it.
      expect(loadConfig({ ...REQUIRED, YMQ_QUEUE_URL: QUEUE.YMQ_QUEUE_URL }).ymq).toBeNull();
      expect(loadConfig({ ...REQUIRED, YMQ_ACCESS_KEY_ID: "a" }).ymq).toBeNull();
    });

    it("still rejects a malformed queue URL", () => {
      expect(() => loadConfig({ ...REQUIRED, YMQ_QUEUE_URL: "not-a-url" })).toThrow(/YMQ_QUEUE_URL/);
    });
  });
});
