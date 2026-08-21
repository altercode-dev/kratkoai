import { fileURLToPath } from "node:url";
import { dirname, join, resolve } from "node:path";
import { PgClient } from "../adapters/postgres/pg-client";
import { applyMigrations, readMigrations } from "./migrate";
import { createLogger } from "../utils/logger";

/**
 * Applies pending migrations, then exits. Run as a job before a rollout,
 * not from the application at startup — several replicas racing to migrate
 * the same database is a good way to corrupt it.
 */

const logger = createLogger();

function migrationsDir(): string {
  const fromEnv = process.env.MIGRATIONS_DIR;
  if (fromEnv) return resolve(fromEnv);

  // Bundled next to dist/ in the container image.
  const here = dirname(fileURLToPath(import.meta.url));
  return join(here, "..", "migrations-postgres");
}

async function main(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is required");

  const dir = migrationsDir();
  const migrations = readMigrations(dir);

  if (migrations.length === 0) {
    throw new Error(`No migrations found in ${dir}`);
  }

  const sql = new PgClient({
    connectionString,
    ssl: process.env.DATABASE_CA_CERT ? { ca: process.env.DATABASE_CA_CERT } : undefined,
  });

  try {
    const result = await applyMigrations(sql, migrations, (m) => logger.info(m));
    logger.info("Migrations complete", {
      applied: result.applied.length,
      alreadyApplied: result.alreadyApplied.length,
    });
  } finally {
    await sql.close();
  }
}

main().catch((error) => {
  logger.error("Migration failed", { error: String(error) });
  process.exit(1);
});
