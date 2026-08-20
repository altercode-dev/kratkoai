import { Context, Next } from "hono";
import { AppEnv } from "../types/hono";

export async function rateLimitMiddleware(c: Context<AppEnv>, next: Next) {
  const limiter = c.get("services").rateLimiter;
  if (!limiter) {
    await next();
    return;
  }

  const key = c.req.header("CF-Connecting-IP") ?? "anonymous";
  try {
    const { success } = await limiter.limit(key);
    if (!success) {
      return c.json({ error: "Too many requests" }, 429);
    }
  } catch {
    // Fail open: a limiter outage must not take the API down.
  }
  await next();
}
