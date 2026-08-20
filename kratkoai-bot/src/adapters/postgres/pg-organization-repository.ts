import type { OrganizationRepository } from "../../ports";
import type { SqlClient } from "./client";

/**
 * PostgreSQL implementation of the organisation port.
 *
 * Every other table references `organizations(id)`. In the D1 schema nothing
 * ever created those rows, so every dependent write failed its foreign key
 * check — see docs/MIGRATION_FINDINGS.md finding 1. PostgreSQL enforces the
 * same constraint and has no KV store underneath to mask it, so write paths
 * call `ensure()` before touching dependent tables.
 */
export class PgOrganizationRepository implements OrganizationRepository {
  constructor(private sql: SqlClient) {}

  async ensure(orgId: string, name?: string): Promise<void> {
    await this.sql.query(
      `INSERT INTO organizations (id, name)
       VALUES ($1, $2)
       ON CONFLICT (id) DO NOTHING`,
      [orgId, name ?? ""],
    );
  }
}
