import type { CachePort, CachePutOptions } from "../../ports";

/** Cloudflare KV implementation of the cache port. */
export class KvCache implements CachePort {
  constructor(private kv: KVNamespace) {}

  async get(key: string): Promise<string | null> {
    return this.kv.get(key);
  }

  async put(key: string, value: string, options?: CachePutOptions): Promise<void> {
    if (options?.expirationTtlSeconds) {
      await this.kv.put(key, value, { expirationTtl: options.expirationTtlSeconds });
      return;
    }
    await this.kv.put(key, value);
  }

  async delete(key: string): Promise<void> {
    await this.kv.delete(key);
  }
}
