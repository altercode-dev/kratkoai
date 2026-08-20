import { Context, Next } from "hono";
import { AppEnv } from "../types/hono";
import { AuthContext } from "../types/env";
import type { IdentityProvider } from "../ports";

/**
 * Pull a bearer token off a request.
 *
 * Browsers cannot set headers on a WebSocket upgrade, so `?token=` is
 * accepted as a fallback for the stream endpoint.
 */
export function extractToken(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (match) return match[1];

  return new URL(request.url).searchParams.get("token");
}

export async function authenticate(
  request: Request,
  identity: IdentityProvider,
): Promise<AuthContext | null> {
  const token = extractToken(request);
  if (!token) return null;
  return identity.verifyToken(token);
}

export async function authMiddleware(c: Context<AppEnv>, next: Next) {
  const auth = await authenticate(c.req.raw, c.get("services").identity);
  if (!auth) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("auth", auth);
  await next();
}
