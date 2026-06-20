import { Context, Next } from "hono";
import { Env } from "../types/env";

export async function rateLimitMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  if (!c.env.RATE_LIMITER) {
    await next();
    return;
  }

  const userId = c.req.header("CF-Connecting-IP") ?? "anonymous";
  try {
    const { success } = await c.env.RATE_LIMITER.limit({ key: userId });
    if (!success) {
      return c.json({ error: "Too many requests" }, 429);
    }
  } catch {
    // Fail open on rate limiter errors
  }
  await next();
}
