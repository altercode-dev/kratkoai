import type {
  KnowledgeRepository,
  KnowledgeRecord,
  OrganizationRepository,
} from "../../ports";

export interface KnowledgeRow {
  org_id: string;
  content: string;
  updated_at: number;
}

export class D1KnowledgeRepository implements KnowledgeRepository {
  constructor(
    private db: D1Database,
    private organizations: OrganizationRepository,
  ) {}

  async get(orgId: string): Promise<KnowledgeRecord> {
    const row = await this.db.prepare(
      "SELECT content, updated_at FROM knowledge_base WHERE org_id = ?"
    ).bind(orgId).first<KnowledgeRow>();

    return {
      content: row?.content ?? "",
      updatedAt: row ? row.updated_at * 1000 : 0,
    };
  }

  async upsert(orgId: string, content: string): Promise<number> {
    await this.organizations.ensure(orgId);

    const now = Math.floor(Date.now() / 1000);
    await this.db.prepare(`
      INSERT OR REPLACE INTO knowledge_base (org_id, content, updated_at)
      VALUES (?, ?, ?)
    `).bind(orgId, content, now).run();
    return now * 1000;
  }
}
