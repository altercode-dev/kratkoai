import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { getKnowledge, setKnowledge } from "../services/knowledge";
import { ingestKnowledgeBase } from "../services/rag";

const MAX_KNOWLEDGE_CHARS = 200_000;

const knowledge = new Hono<AppEnv>();

knowledge.get("/", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");

  // D1-first, cache-fallback. The D1 mirror is empty in practice, so this
  // reads back blank — see docs/MIGRATION_FINDINGS.md finding 1.
  const kb = svc.knowledge
    ? await svc.knowledge.get(auth.orgId)
    : await getKnowledge(svc.cache, auth.orgId);

  return c.json({
    content: kb.content,
    size: kb.content.length,
    updatedAt: kb.updatedAt,
    hasKnowledge: !!kb.content,
  });
});

knowledge.post("/", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" || typeof (body as Record<string, unknown>).content !== "string") {
    return c.json({ error: "Invalid body" }, 400);
  }

  const content = (body as Record<string, unknown>).content as string;
  if (!content.trim()) return c.json({ error: "content не может быть пустым" }, 400);

  if (content.length > MAX_KNOWLEDGE_CHARS) {
    return c.json({ error: "Файл слишком большой. Максимум — 200 000 символов (~150 страниц)" }, 413);
  }

  // Dual-write: cache + D1
  const [now] = await Promise.all([
    setKnowledge(svc.cache, auth.orgId, content),
    svc.knowledge ? svc.knowledge.upsert(auth.orgId, content) : Promise.resolve(0),
  ]);

  let chunksCount = 0;
  try {
    const result = await ingestKnowledgeBase(auth.orgId, content, svc.vectors, svc.embeddings);
    chunksCount = result.chunksCount;
  } catch (err) {
    console.error("[knowledge] vector ingest failed:", err);
  }

  return c.json({ ok: true, size: content.length, updatedAt: now, chunksCount });
});

export default knowledge;
