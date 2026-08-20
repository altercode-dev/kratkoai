import type { CachePort, KnowledgeRecord } from "../ports";

export function knowledgeKey(orgId: string): string {
  return `__knowledge__:${orgId}`;
}

export function knowledgeUpdatedKey(orgId: string): string {
  return `__knowledge_updated__:${orgId}`;
}

export async function getKnowledge(cache: CachePort, orgId: string): Promise<KnowledgeRecord> {
  const [content, updatedRaw] = await Promise.all([
    cache.get(knowledgeKey(orgId)),
    cache.get(knowledgeUpdatedKey(orgId)),
  ]);
  const updatedAt = updatedRaw ? Number.parseInt(updatedRaw, 10) : 0;
  return {
    content: content ?? "",
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
  };
}

export async function setKnowledge(
  cache: CachePort,
  orgId: string,
  content: string,
): Promise<number> {
  const now = Date.now();
  await Promise.all([
    cache.put(knowledgeKey(orgId), content),
    cache.put(knowledgeUpdatedKey(orgId), String(now)),
  ]);
  return now;
}
