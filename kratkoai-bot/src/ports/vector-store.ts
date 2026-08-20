/**
 * Vector store port for the RAG knowledge base.
 *
 * Backed by Cloudflare Vectorize today, Qdrant after the migration.
 */

export interface VectorRecord {
  id: string;
  values: number[];
  metadata: {
    orgId: string;
    text: string;
    chunkIndex: number;
  };
}

export interface VectorMatch {
  id: string;
  score: number;
  metadata: Record<string, unknown> | undefined;
}

export interface VectorQueryOptions {
  topK: number;
  /** Tenant isolation. Every query in KratkoAI is scoped to one organisation. */
  orgId: string;
}

export interface VectorStore {
  upsert(records: VectorRecord[]): Promise<void>;
  query(vector: number[], options: VectorQueryOptions): Promise<VectorMatch[]>;
  /** Remove every vector belonging to an organisation (GDPR / 152-FZ erasure). */
  deleteByOrg(orgId: string): Promise<void>;
}
