import { describe, it, expect, beforeEach } from "vitest";
import { FakeRedis } from "./helpers/fake-redis";
import { RedisCache } from "../src/adapters/redis/redis-cache";
import { RedisRateLimiter } from "../src/adapters/redis/redis-rate-limiter";
import { saveBotToken, getBotToken, getOrgIdByToken, deleteBotToken } from "../src/services/bot";

describe("RedisCache", () => {
  let redis: FakeRedis;
  let cache: RedisCache;

  beforeEach(() => {
    redis = new FakeRedis();
    cache = new RedisCache(redis);
  });

  it("round-trips a value", async () => {
    await cache.put("bot:org1", "token-abc");
    expect(await cache.get("bot:org1")).toBe("token-abc");
  });

  it("returns null for a missing key", async () => {
    expect(await cache.get("nope")).toBeNull();
  });

  it("deletes a key", async () => {
    await cache.put("k", "v");
    await cache.delete("k");
    expect(await cache.get("k")).toBeNull();
  });

  it("overwrites an existing value", async () => {
    await cache.put("k", "first");
    await cache.put("k", "second");
    expect(await cache.get("k")).toBe("second");
  });

  it("expires a value once its TTL passes", async () => {
    await cache.put("session", "v", { expirationTtlSeconds: 60 });

    redis.advance(59_000);
    expect(await cache.get("session")).toBe("v");

    redis.advance(2_000);
    expect(await cache.get("session")).toBeNull();
  });

  it("keeps a value indefinitely when no TTL is given", async () => {
    await cache.put("permanent", "v");
    redis.advance(365 * 24 * 60 * 60 * 1000);
    expect(await cache.get("permanent")).toBe("v");
  });

  it("namespaces keys so it can share a Redis instance", async () => {
    const other = new RedisCache(redis, "other:");
    await cache.put("same-key", "mine");
    await other.put("same-key", "theirs");

    expect(await cache.get("same-key")).toBe("mine");
    expect(await other.get("same-key")).toBe("theirs");
  });
});

describe("RedisRateLimiter", () => {
  let redis: FakeRedis;
  let limiter: RedisRateLimiter;

  beforeEach(() => {
    redis = new FakeRedis();
    // Matches the Cloudflare binding this replaces: 100 requests / 60s.
    limiter = new RedisRateLimiter(redis, { limit: 100, periodSeconds: 60 }, redis.now);
  });

  it("allows requests up to the limit", async () => {
    for (let i = 0; i < 100; i++) {
      expect((await limiter.limit("1.2.3.4")).success).toBe(true);
    }
  });

  it("rejects the request past the limit", async () => {
    for (let i = 0; i < 100; i++) await limiter.limit("1.2.3.4");
    expect((await limiter.limit("1.2.3.4")).success).toBe(false);
  });

  it("counts each caller separately", async () => {
    for (let i = 0; i < 100; i++) await limiter.limit("1.2.3.4");

    expect((await limiter.limit("1.2.3.4")).success).toBe(false);
    expect((await limiter.limit("5.6.7.8")).success).toBe(true);
  });

  it("lets a blocked caller through in the next window", async () => {
    for (let i = 0; i < 101; i++) await limiter.limit("1.2.3.4");
    expect((await limiter.limit("1.2.3.4")).success).toBe(false);

    redis.advance(60_000);
    expect((await limiter.limit("1.2.3.4")).success).toBe(true);
  });

  it("does not slide the window forward on each request", async () => {
    // EXPIRE ... NX semantics: the TTL is set once, by the first request.
    await limiter.limit("1.2.3.4");
    const initial = redis.ttl("ratelimit:1.2.3.4:28333333");

    redis.advance(10_000);
    await limiter.limit("1.2.3.4");

    expect(redis.ttl("ratelimit:1.2.3.4:28333333")).toBeLessThan(initial!);
  });

  it("expires counters instead of accumulating them", async () => {
    await limiter.limit("caller");
    expect(redis.size).toBe(1);

    redis.advance(61_000);
    expect(redis.size).toBe(0);
  });
});

describe("bot token service on Redis", () => {
  // The services were written against Cloudflare KV. Running them unchanged
  // against the Redis adapter is the real check that the port holds.
  let redis: FakeRedis;
  let cache: RedisCache;

  beforeEach(() => {
    redis = new FakeRedis();
    cache = new RedisCache(redis);
  });

  it("stores and retrieves a bot token", async () => {
    await saveBotToken(cache, "org1", "tok-123");
    expect(await getBotToken(cache, "org1", "fallback")).toBe("tok-123");
  });

  it("falls back when nothing is stored", async () => {
    expect(await getBotToken(cache, "unknown", "fallback")).toBe("fallback");
  });

  it("resolves an org from a token hash", async () => {
    await saveBotToken(cache, "org1", "tok-123");
    expect(await getOrgIdByToken(cache, "tok-123")).toBe("org1");
    expect(await getOrgIdByToken(cache, "other")).toBeNull();
  });

  it("round-trips an encrypted token", async () => {
    const key = "test-encryption-key-32-chars!!";
    await saveBotToken(cache, "org1", "secret", key);

    expect(await redis.get("kratkoai:bot:org1")).not.toBe("secret");
    expect(await getBotToken(cache, "org1", "fallback", key)).toBe("secret");
  });

  it("clears both the token and its index on delete", async () => {
    await saveBotToken(cache, "org1", "tok-123");
    await deleteBotToken(cache, "org1", "tok-123");

    expect(await getBotToken(cache, "org1", "fallback")).toBe("fallback");
    expect(await getOrgIdByToken(cache, "tok-123")).toBeNull();
  });
});
