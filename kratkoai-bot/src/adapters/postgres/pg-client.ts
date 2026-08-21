import { Pool, type PoolClient, type PoolConfig } from "pg";
import type { SqlClient, SqlResult } from "./client";

/** A SqlClient bound to one checked-out connection, used inside transactions. */
class PgConnection implements SqlClient {
  constructor(private client: PoolClient) {}

  async query<T = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<SqlResult<T>> {
    const result = await this.client.query(text, params);
    return { rows: result.rows as T[], rowCount: result.rowCount ?? 0 };
  }

  async exec(sql: string): Promise<void> {
    // No parameters, so this uses the simple query protocol and accepts
    // multiple statements.
    await this.client.query(sql);
  }

  async transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T> {
    // Already inside one; nesting would need savepoints, which nothing here
    // requires.
    return fn(this);
  }
}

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

  async exec(sql: string): Promise<void> {
    await this.pool.query(sql);
  }

  async transaction<T>(fn: (tx: SqlClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(new PgConnection(client));
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      // Must run even if ROLLBACK fails, or the pool leaks a connection per
      // failed transaction until it is exhausted.
      client.release();
    }
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
