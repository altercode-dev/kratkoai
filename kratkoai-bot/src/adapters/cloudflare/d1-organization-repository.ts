import type { OrganizationRepository } from "../../ports";

/**
 * D1 implementation of the organisation port.
 *
 * Every dependent table declares `REFERENCES organizations(id)`, but no code
 * path has ever inserted a row here — which makes every D1 write fail its
 * foreign key check. See docs/MIGRATION_FINDINGS.md.
 *
 * This adapter exists so write paths can establish the parent row first. It
 * is not yet wired into those paths: doing so changes behaviour, so it lands
 * with the PostgreSQL port rather than in this phase.
 */
export class D1OrganizationRepository implements OrganizationRepository {
  constructor(private db: D1Database) {}

  async ensure(orgId: string, name?: string): Promise<void> {
    await this.db.prepare(
      "INSERT OR IGNORE INTO organizations (id, name) VALUES (?, ?)"
    ).bind(orgId, name ?? orgId).run();
  }
}
