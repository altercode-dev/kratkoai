import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { getKnowledge, setKnowledge } from "../services/knowledge";

const knowledge = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

knowledge.get("/", async (c) => {
  const auth = c.get("auth");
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

  const now = await setKnowledge(c.env, auth.orgId, content);
  return c.json({ ok: true, size: content.length, updatedAt: now });
});

export default knowledge;
