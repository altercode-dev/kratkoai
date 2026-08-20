import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { getKnowledge, setKnowledge } from "../services/knowledge";
import { D1KnowledgeRepository } from "../adapters/cloudflare/d1-knowledge-repository";
import { ingestKnowledgeBase } from "../services/rag";

const knowledge = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

knowledge.get("/", async (c) => {
  const auth = c.get("auth");

  // D1-first, KV-fallback
  if (c.env.DB) {
    const kbDB = new D1KnowledgeRepository(c.env.DB);
    const kb = await kbDB.get(auth.orgId);
    return c.json({
      content: kb.content,
      size: kb.content.length,
      updatedAt: kb.updatedAt,
      hasKnowledge: !!kb.content,
    });
  }

  const kb = await getKnowledge(c.env, auth.orgId);
  return c.json({
    content: kb.content,
    size: kb.content.length,
    updatedAt: kb.updatedAt,
    hasKnowledge: !!kb.content,
  });
});

knowledge.post("/", async (c) => {
  const auth = c.get("auth");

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

  if (content.length > 200_000) {
    return c.json({ error: "Файл слишком большой. Максимум — 200 000 символов (~150 страниц)" }, 413);
  }

  // Dual-write: KV + D1
  const kvPromise = setKnowledge(c.env, auth.orgId, content);
  const d1Promise = c.env.DB ? new D1KnowledgeRepository(c.env.DB).upsert(auth.orgId, content) : Promise.resolve(0);

  const [now] = await Promise.all([kvPromise, d1Promise]);

  // Ingest into Vectorize for RAG (if available)
  let chunksCount = 0;
  if (c.env.VECTORIZE && c.env.AI) {
    try {
      const result = await ingestKnowledgeBase(auth.orgId, content, c.env);
      chunksCount = result.chunksCount;
    } catch (err) {
      console.error("[knowledge] Vectorize ingest failed:", err);
    }
  }

  return c.json({ ok: true, size: content.length, updatedAt: now, chunksCount });
});

export default knowledge;
