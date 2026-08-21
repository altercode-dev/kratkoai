import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { SqlClient, SqlResult } from "../../src/adapters/postgres/client";

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATION = join(here, "../../migrations-postgres/0001_init.sql");

/**
 * SqlClient backed by PGlite — real PostgreSQL compiled to WASM, in-process.
 *
 * Using an actual PostgreSQL engine rather than a mock matters here: the bug
 * this migration exists to fix is a foreign key violation, and only a real
 * engine enforces those.
 */
export class PgliteClient implements SqlClient {
  constructor(private db: PGlite) {}

  async query<T = Record<string, unknown>>(
    text: string,
    params: unknown[] = [],
  ): Promise<SqlResult<T>> {
    const result = await this.db.query(text, params as never[]);
    return {
      rows: result.rows as T[],
      rowCount: result.affectedRows ?? result.rows.length,
    };
  }

  async exec(sql: string): Promise<void> {
    // PGlite.exec accepts multiple statements; query does not.
    await this.db.exec(sql);
  }

  async transaction<T>(fn: (tx: PgliteClient) => Promise<T>): Promise<T> {
    // PGlite is a single connection, so BEGIN/COMMIT here cannot stray onto
    // another one the way a pooled client could.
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

  async close(): Promise<void> {
    await this.db.close();
  }
}

/** Fresh, migrated, isolated database. */
export async function createTestDatabase(): Promise<PgliteClient> {
  const db = await PGlite.create();
  await db.exec(readFileSync(MIGRATION, "utf8"));
  return new PgliteClient(db);
}
