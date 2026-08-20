import type { KnowledgeRepository, KnowledgeRecord, OrganizationRepository } from "../../ports";
import { SqlClient, toEpochMillis } from "./client";

export class PgKnowledgeRepository implements KnowledgeRepository {
  constructor(
    private sql: SqlClient,
    private organizations: OrganizationRepository,
  ) {}

  async get(orgId: string): Promise<KnowledgeRecord> {
    const { rows } = await this.sql.query(
      "SELECT content, updated_at FROM knowledge_base WHERE org_id = $1",
      [orgId],
    );

    if (rows.length === 0) return { content: "", updatedAt: 0 };

    return {
      content: String(rows[0].content ?? ""),
      updatedAt: toEpochMillis(rows[0].updated_at),
    };
  }

  async upsert(orgId: string, content: string): Promise<number> {
    await this.organizations.ensure(orgId);

    const { rows } = await this.sql.query(
      `INSERT INTO knowledge_base (org_id, content, updated_at)
       VALUES ($1, $2, now())
       ON CONFLICT (org_id) DO UPDATE SET
         content = EXCLUDED.content,
         updated_at = now()
       RETURNING updated_at`,
      [orgId, content],
    );

    return toEpochMillis(rows[0]?.updated_at);
  }
}
