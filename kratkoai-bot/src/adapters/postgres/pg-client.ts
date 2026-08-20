import { Pool, type PoolConfig } from "pg";
import type { SqlClient, SqlResult } from "./client";

/**
 * Production SqlClient backed by a `pg` connection pool.
 *
 * Yandex Managed PostgreSQL terminates TLS with its own CA, so deployments
 * pass the CA bundle through `ssl`. Pool sizing belongs to the caller: the
 * right number depends on how many API replicas share the cluster's
 * connection limit.
 */
export class PgClient implements SqlClient {
  private pool: Pool;

  constructor(config: PoolConfig | Pool) {
    this.pool = config instanceof Pool ? config : new Pool(config);
  }

  async query<T = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<SqlResult<T>> {
    const result = await this.pool.query(text, params);
    return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
