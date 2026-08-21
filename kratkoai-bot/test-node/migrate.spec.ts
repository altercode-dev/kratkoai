import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { PgliteClient } from "./helpers/pglite";
import { applyMigrations, readMigrations, MIGRATIONS_TABLE } from "../src/runtime/migrate";

const here = dirname(fileURLToPath(import.meta.url));
const MIGRATIONS_DIR = join(here, "../migrations-postgres");

describe("migration runner", () => {
  let sql: PgliteClient;

  beforeEach(async () => {
    // Unmigrated, unlike the helper used by the repository tests.
    sql = new PgliteClient(await PGlite.create());
  });

  afterEach(async () => {
    await sql.close();
  });

  async function tableExists(name: string): Promise<boolean> {
    const { rows } = await sql.query("SELECT to_regclass($1) AS oid", [name]);
    return rows[0]?.oid !== null;
  }

  it("applies the real project migrations", async () => {
    const migrations = readMigrations(MIGRATIONS_DIR);
    expect(migrations.length).toBeGreaterThan(0);

    const result = await applyMigrations(sql, migrations);

    expect(result.applied).toEqual(migrations.map((m) => m.name));
    expect(await tableExists("chats")).toBe(true);
    expect(await tableExists("organizations")).toBe(true);
  });

  it("is idempotent across repeated runs", async () => {
    const migrations = readMigrations(MIGRATIONS_DIR);

    await applyMigrations(sql, migrations);
    const second = await applyMigrations(sql, migrations);

    expect(second.applied).toEqual([]);
    expect(second.alreadyApplied).toEqual(migrations.map((m) => m.name));
  });

  it("records what it applied", async () => {
    await applyMigrations(sql, [{ name: "0001_test.sql", sql: "CREATE TABLE t (id int)" }]);

    const { rows } = await sql.query(`SELECT name FROM ${MIGRATIONS_TABLE}`);
    expect(rows.map((r) => r.name)).toEqual(["0001_test.sql"]);
  });

  it("applies files in lexical order", () => {
    // Numbering is what makes ordering deterministic; readdir order is not.
    const names = readMigrations(MIGRATIONS_DIR).map((m) => m.name);
    expect([...names].sort()).toEqual(names);
  });

  it("only skips migrations it has actually run", async () => {
    await applyMigrations(sql, [{ name: "0001_a.sql", sql: "CREATE TABLE a (id int)" }]);

    const result = await applyMigrations(sql, [
      { name: "0001_a.sql", sql: "CREATE TABLE a (id int)" },
      { name: "0002_b.sql", sql: "CREATE TABLE b (id int)" },
    ]);

    expect(result.applied).toEqual(["0002_b.sql"]);
    expect(await tableExists("b")).toBe(true);
  });

  it("rolls back a failed migration rather than leaving it half applied", async () => {
    await expect(
      applyMigrations(sql, [
        {
          name: "0001_bad.sql",
          sql: "CREATE TABLE good (id int); CREATE TABLE bad (id nonsense_type);",
        },
      ]),
    ).rejects.toThrow(/0001_bad\.sql/);

    // The valid statement preceding the failure must not survive.
    expect(await tableExists("good")).toBe(false);
  });

  it("does not record a migration that failed", async () => {
    await applyMigrations(sql, [{ name: "0001_ok.sql", sql: "CREATE TABLE ok (id int)" }]);

    await expect(
      applyMigrations(sql, [
        { name: "0001_ok.sql", sql: "CREATE TABLE ok (id int)" },
        { name: "0002_bad.sql", sql: "SELECT * FROM does_not_exist" },
      ]),
    ).rejects.toThrow();

    const { rows } = await sql.query(`SELECT name FROM ${MIGRATIONS_TABLE}`);
    expect(rows.map((r) => r.name)).toEqual(["0001_ok.sql"]);
  });

  it("can retry after a failure is fixed", async () => {
    await expect(
      applyMigrations(sql, [{ name: "0001.sql", sql: "SELECT * FROM missing" }]),
    ).rejects.toThrow();

    const result = await applyMigrations(sql, [
      { name: "0001.sql", sql: "CREATE TABLE fixed (id int)" },
    ]);

    expect(result.applied).toEqual(["0001.sql"]);
    expect(await tableExists("fixed")).toBe(true);
  });

  it("produces the schema the repositories expect", async () => {
    // Guards against the migration files and the adapters drifting apart.
    await applyMigrations(sql, readMigrations(MIGRATIONS_DIR));

    const raw = readFileSync(join(MIGRATIONS_DIR, "0001_init.sql"), "utf8");
    expect(raw).toContain("REFERENCES organizations(id)");

    for (const table of [
      "organizations",
      "chats",
      "messages",
      "knowledge_base",
      "bot_tokens",
      "organization_settings",
    ]) {
      expect(await tableExists(table), `${table} should exist`).toBe(true);
    }
  });
});
