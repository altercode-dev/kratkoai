import type {
  VectorStore,
  VectorRecord,
  VectorMatch,
  VectorQueryOptions,
} from "../../ports";

/**
 * Qdrant implementation of the vector store port, replacing Cloudflare
 * Vectorize.
 *
 * Uses the REST API directly rather than the official client: the surface
 * needed here is four endpoints, and every request is exercised by tests.
 *
 * Closes docs/MIGRATION_FINDINGS.md finding 6. Vectorize has no delete-by-
 * filter, so an organisation's vectors could not be erased on a GDPR/152-FZ
 * request; Qdrant filters deletes natively.
 */

const REQUEST_TIMEOUT_MS = 30_000;

export interface QdrantConfig {
  url: string;
  /** Qdrant API key, sent as `api-key`. Omitted for an unsecured local instance. */
  apiKey?: string;
  collection: string;
}

export interface CollectionOptions {
  /** Must match the embedding provider's width. */
  dimensions: number;
  distance?: "Cosine" | "Dot" | "Euclid";
}

interface SearchResponse {
  result?: Array<{ id: string | number; score: number; payload?: Record<string, unknown> }>;
}

/**
 * Qdrant point ids must be unsigned integers or UUIDs, but KratkoAI chunk ids
 * are strings shaped `${orgId}:chunk:${n}`. Hash them into a deterministic
 * UUID so re-ingesting the same chunk overwrites its point instead of
 * creating a duplicate. The original id is kept in the payload.
 */
export async function chunkIdToPointId(chunkId: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chunkId));
  const bytes = new Uint8Array(digest).slice(0, 16);

  // Stamp the UUID version/variant bits so Qdrant accepts it as a valid UUID.
  bytes[6] = (bytes[6] & 0x0f) | 0x50;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join("-");
}

export class QdrantStore implements VectorStore {
  constructor(private config: QdrantConfig) {}

  private async request<T>(method: string, path: string, body?: unknown): Promise<T> {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.config.apiKey) headers["api-key"] = this.config.apiKey;

    let response: Response;
    try {
      response = await fetch(`${this.config.url}${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      // A bare "fetch failed" gives an operator nothing to act on. Name the
      // service and the address that could not be reached.
      throw new Error(
        `Qdrant unreachable at ${this.config.url}${path}: ${String(error)}`,
      );
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(`Qdrant ${response.status} on ${path}: ${detail.slice(0, 300)}`);
    }

    return response.json() as Promise<T>;
  }

  /** Tenant isolation: every query and delete is scoped by this filter. */
  private orgFilter(orgId: string) {
    return { must: [{ key: "orgId", match: { value: orgId } }] };
  }

  /**
   * Create the collection and the payload index if they do not exist.
   * Called at startup rather than per request.
   */
  async ensureCollection(options: CollectionOptions): Promise<void> {
    let exists: Response;
    try {
      exists = await fetch(`${this.config.url}/collections/${this.config.collection}`, {
        method: "GET",
        headers: this.config.apiKey ? { "api-key": this.config.apiKey } : {},
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new Error(`Qdrant unreachable at ${this.config.url}: ${String(error)}`);
    }

    if (exists.ok) return;

    await this.request("PUT", `/collections/${this.config.collection}`, {
      vectors: { size: options.dimensions, distance: options.distance ?? "Cosine" },
    });

    // Without a keyword index on orgId, every tenant-filtered query degrades
    // into a full scan of the collection.
    await this.request("PUT", `/collections/${this.config.collection}/index`, {
      field_name: "orgId",
      field_schema: "keyword",
    });
  }

  async upsert(records: VectorRecord[]): Promise<void> {
    if (records.length === 0) return;

    const points = await Promise.all(
      records.map(async (record) => ({
        id: await chunkIdToPointId(record.id),
        vector: record.values,
        payload: {
          chunkId: record.id,
          orgId: record.metadata.orgId,
          text: record.metadata.text,
          chunkIndex: record.metadata.chunkIndex,
        },
      })),
    );

    await this.request("PUT", `/collections/${this.config.collection}/points?wait=true`, {
      points,
    });
  }

  async query(vector: number[], options: VectorQueryOptions): Promise<VectorMatch[]> {
    const data = await this.request<SearchResponse>(
      "POST",
      `/collections/${this.config.collection}/points/search`,
      {
        vector,
        limit: options.topK,
        filter: this.orgFilter(options.orgId),
        with_payload: true,
      },
    );

    return (data.result ?? []).map((match) => ({
      id: String(match.payload?.chunkId ?? match.id),
      score: match.score,
      metadata: match.payload,
    }));
  }

  async deleteByOrg(orgId: string): Promise<void> {
    await this.request("POST", `/collections/${this.config.collection}/points/delete?wait=true`, {
      filter: this.orgFilter(orgId),
    });
  }
}
