import { Env } from "../types/env";

export function knowledgeKey(orgId: string): string {
  return `__knowledge__:${orgId}`;
}

export function knowledgeUpdatedKey(orgId: string): string {
  return `__knowledge_updated__:${orgId}`;
}

export async function getKnowledge(env: Env, orgId: string): Promise<{ content: string; updatedAt: number }> {
  const [content, updatedRaw] = await Promise.all([
    env.MESSAGES_DB.get(knowledgeKey(orgId)),
    env.MESSAGES_DB.get(knowledgeUpdatedKey(orgId)),
  ]);
  const updatedAt = updatedRaw ? Number.parseInt(updatedRaw, 10) : 0;
  return {
    content: content ?? "",
    updatedAt: Number.isFinite(updatedAt) ? updatedAt : 0,
  };
}

export async function setKnowledge(env: Env, orgId: string, content: string): Promise<number> {
  const now = Date.now();
  await Promise.all([
    env.MESSAGES_DB.put(knowledgeKey(orgId), content),
    env.MESSAGES_DB.put(knowledgeUpdatedKey(orgId), String(now)),
  ]);
  console.log(`[knowledge] org=${orgId} updated, size: ${content.length} chars`);
  return now;
}
