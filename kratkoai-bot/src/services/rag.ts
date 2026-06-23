import { Env } from "../types/env";

const CHUNK_SIZE = 512;
const CHUNK_OVERLAP = 64;

export function chunkText(text: string, sourceId: string): Array<{ id: string; text: string; index: number }> {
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
  env: Env,
): Promise<{ chunksCount: number }> {
  if (!env.VECTORIZE) return { chunksCount: 0 };

  const chunks = chunkText(content, orgId);

  if (chunks.length === 0) return { chunksCount: 0 };

  const BATCH_SIZE = 50;
  for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
    const batch = chunks.slice(i, i + BATCH_SIZE);
    const embedResult = await env.AI.run("@cf/baai/bge-base-en-v1.5" as keyof AiModels, {
      text: batch.map((c) => c.text),
    });

    const embedData = embedResult as { data: number[][] };

    await env.VECTORIZE!.upsert(batch.map((chunk, j) => ({
      id: chunk.id,
      values: embedData.data[j],
      metadata: {
        orgId,
        text: chunk.text,
        chunkIndex: chunk.index,
      },
    })));
  }

  return { chunksCount: chunks.length };
}

export async function queryKnowledge(
  orgId: string,
  userQuery: string,
  env: Env,
): Promise<string> {
  if (!env.VECTORIZE || !env.AI) return "";

  const queryEmbedding = await env.AI.run("@cf/baai/bge-base-en-v1.5" as keyof AiModels, {
    text: [userQuery],
  });

  const embedData = queryEmbedding as { data: number[][] };

  const results = await env.VECTORIZE.query(embedData.data[0], {
    topK: 8,
    filter: { orgId },
    returnMetadata: "all",
  });

  const context = results.matches
    .map((m) => (m.metadata as Record<string, unknown>)?.text)
    .filter(Boolean)
    .join("\n\n---\n\n")
    .slice(0, 4000);

  return context;
}
