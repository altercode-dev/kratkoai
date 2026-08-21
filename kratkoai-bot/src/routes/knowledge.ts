import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { ingestKnowledgeBase } from "../services/rag";
import { AppError } from "../utils/errors";

const MAX_KNOWLEDGE_CHARS = 200_000;

const knowledge = new Hono<AppEnv>();

/**
 * PostgreSQL is the only knowledge store now. It was previously written to
 * both KV and D1, then read back from D1 — which was always empty, so the
 * dashboard and the bot both saw a blank knowledge base. See
 * docs/MIGRATION_FINDINGS.md finding 1.
 */

knowledge.get("/", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").knowledge;
  if (!repo) throw new AppError(503, "Knowledge storage unavailable");

  const kb = await repo.get(auth.orgId);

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
  if (!svc.knowledge) throw new AppError(503, "Knowledge storage unavailable");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  const content = (body as Record<string, unknown> | null)?.content;
  if (!body || typeof body !== "object" || typeof content !== "string") {
    return c.json({ error: "Invalid body" }, 400);
  }

  if (!content.trim()) return c.json({ error: "content не может быть пустым" }, 400);

  if (content.length > MAX_KNOWLEDGE_CHARS) {
    return c.json(
      { error: "Файл слишком большой. Максимум — 200 000 символов (~150 страниц)" },
      413,
    );
  }

  const updatedAt = await svc.knowledge.upsert(auth.orgId, content);

  // Re-index for RAG. Failure here leaves the stored text correct but
  // retrieval stale, so it is reported rather than swallowed.
  let chunksCount = 0;
  let indexed = true;
  try {
    const result = await ingestKnowledgeBase(auth.orgId, content, svc.vectors, svc.embeddings);
    chunksCount = result.chunksCount;
  } catch (err) {
    indexed = false;
    c.get("logger").error("Knowledge vector ingest failed", {
      error: String(err),
      orgId: auth.orgId,
    });
  }

  return c.json({ ok: true, size: content.length, updatedAt, chunksCount, indexed });
});

export default knowledge;
