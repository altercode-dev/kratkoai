/**
 * Key/value cache port.
 *
 * Backed by Cloudflare KV today, Redis (Valkey) after the migration.
 * Deliberately minimal: only the operations KratkoAI actually performs.
 */

export interface CachePutOptions {
  /** Expire the key after this many seconds. Omitted means "keep indefinitely". */
  expirationTtlSeconds?: number;
}

export interface CachePort {
  get(key: string): Promise<string | null>;
  put(key: string, value: string, options?: CachePutOptions): Promise<void>;
  delete(key: string): Promise<void>;
}
