import type { VectorStore, EmbeddingProvider, VectorRecord } from "../ports";

const CHUNK_SIZE = 512;
const CHUNK_OVERLAP = 64;
const EMBED_BATCH_SIZE = 50;
const TOP_K = 8;
const MAX_CONTEXT_CHARS = 4000;

export function chunkText(
  text: string,
  sourceId: string,
): Array<{ id: string; text: string; index: number }> {
  const words = text.split(/\s+/);
  const chunks: Array<{ id: string; text: string; index: number }> = [];

  for (let i = 0; i < words.length; i += CHUNK_SIZE - CHUNK_OVERLAP) {
    const chunkWords = words.slice(i, i + CHUNK_SIZE);
    chunks.push({
      id: `${sourceId}:chunk:${chunks.length}`,
      text: chunkWords.join(" "),
      index: chunks.length,
    });
  }
  return chunks;
}

export async function ingestKnowledgeBase(
  orgId: string,
  content: string,
  vectors: VectorStore | null,
  embeddings: EmbeddingProvider | null,
): Promise<{ chunksCount: number }> {
  if (!vectors || !embeddings) return { chunksCount: 0 };

  const chunks = chunkText(content, orgId);
  if (chunks.length === 0) return { chunksCount: 0 };

  for (let i = 0; i < chunks.length; i += EMBED_BATCH_SIZE) {
    const batch = chunks.slice(i, i + EMBED_BATCH_SIZE);
    const vectorValues = await embeddings.embedDocuments(batch.map((c) => c.text));

    const records: VectorRecord[] = batch.map((chunk, j) => ({
      id: chunk.id,
      values: vectorValues[j],
      metadata: {
        orgId,
        text: chunk.text,
        chunkIndex: chunk.index,
      },
    }));

    await vectors.upsert(records);
  }

  return { chunksCount: chunks.length };
}

export async function queryKnowledge(
  orgId: string,
  userQuery: string,
  vectors: VectorStore | null,
  embeddings: EmbeddingProvider | null,
): Promise<string> {
  if (!vectors || !embeddings) return "";

  const queryVector = await embeddings.embedQuery(userQuery);
  const matches = await vectors.query(queryVector, { topK: TOP_K, orgId });

  return matches
    .map((m) => m.metadata?.text)
    .filter(Boolean)
    .join("\n\n---\n\n")
    .slice(0, MAX_CONTEXT_CHARS);
}
