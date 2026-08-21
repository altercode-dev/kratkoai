import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { SqlClient } from "../adapters/postgres/client";

/**
 * PostgreSQL migration runner.
 *
 * Replaces `wrangler d1 migrations apply`. Deliberately small: applied
 * migrations are recorded in a table, each file runs once, and anything
 * unexpected stops the run rather than continuing past it.
 */

export const MIGRATIONS_TABLE = "schema_migrations";

export interface MigrationFile {
  name: string;
  sql: string;
}

export interface MigrationResult {
  applied: string[];
  alreadyApplied: string[];
}

/** Read .sql files in lexical order, which is why they are numbered. */
export function readMigrations(dir: string): MigrationFile[] {
  return readdirSync(dir)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => ({ name, sql: readFileSync(join(dir, name), "utf8") }));
}

async function ensureMigrationsTable(sql: SqlClient): Promise<void> {
  await sql.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      name        text PRIMARY KEY,
      applied_at  timestamptz NOT NULL DEFAULT now()
    )
  `);
}

export async function applyMigrations(
  sql: SqlClient,
  migrations: MigrationFile[],
  log: (message: string) => void = () => {},
): Promise<MigrationResult> {
  await ensureMigrationsTable(sql);

  const { rows } = await sql.query(`SELECT name FROM ${MIGRATIONS_TABLE}`);
  const done = new Set(rows.map((row) => String(row.name)));

  const result: MigrationResult = { applied: [], alreadyApplied: [] };

  for (const migration of migrations) {
    if (done.has(migration.name)) {
      result.alreadyApplied.push(migration.name);
      continue;
    }

    log(`applying ${migration.name}`);

    // Each migration runs in its own transaction, so a failure leaves the
    // database at the last complete migration rather than half-way through
    // this one. PostgreSQL supports transactional DDL, which is what makes
    // this safe and what SQLite made awkward.
    //
    // exec(), not query(): a migration file holds many statements, and the
    // parameterised protocol permits only one per call.
    try {
      await sql.transaction(async (tx) => {
        await tx.exec(migration.sql);
        await tx.query(`INSERT INTO ${MIGRATIONS_TABLE} (name) VALUES ($1)`, [migration.name]);
      });
    } catch (error) {
      throw new Error(`Migration ${migration.name} failed: ${String(error)}`);
    }

    result.applied.push(migration.name);
  }

  return result;
}
