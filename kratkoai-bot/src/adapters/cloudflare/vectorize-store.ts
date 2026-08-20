import type {
  VectorStore,
  VectorRecord,
  VectorMatch,
  VectorQueryOptions,
} from "../../ports";

/** Cloudflare Vectorize implementation of the vector store port. */
export class VectorizeStore implements VectorStore {
  constructor(private index: VectorizeIndex) {}

  async upsert(records: VectorRecord[]): Promise<void> {
    if (records.length === 0) return;
    await this.index.upsert(records);
  }

  async query(vector: number[], options: VectorQueryOptions): Promise<VectorMatch[]> {
    const result = await this.index.query(vector, {
      topK: options.topK,
      filter: { orgId: options.orgId },
      returnMetadata: "all",
    });

    return result.matches.map((match) => ({
      id: match.id,
      score: match.score,
      metadata: match.metadata as Record<string, unknown> | undefined,
    }));
  }

  async deleteByOrg(_orgId: string): Promise<void> {
    // Vectorize has no delete-by-filter operation; erasure requires tracking
    // vector ids per organisation. Qdrant supports filtered deletes natively,
    // so this gap closes with the migration rather than being worked around here.
    throw new Error("deleteByOrg is not supported by the Vectorize adapter");
  }
}
