import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { Context, Next } from "hono";
import { Env, AuthContext } from "../types/env";
import { createLogger, Logger } from "../utils/logger";

const ORG_CLAIM_KEYS = ["org_id", "organization_id", "orgId"] as const;

interface ClerkPayload extends JWTPayload {
  sub: string;
  org_id?: string;
  organization_id?: string;
  orgId?: string;
  o?: { id?: string };
}

function isClerkPayload(p: JWTPayload): p is ClerkPayload {
  return typeof p.sub === "string" && p.sub.length > 0;
}

function extractOrgClaim(payload: ClerkPayload): string | null {
  for (const key of ORG_CLAIM_KEYS) {
    const v = payload[key];
    if (typeof v === "string" && v.length > 0) return v;
  }
  if (payload.o && typeof payload.o.id === "string" && payload.o.id.length > 0) {
    return payload.o.id;
  }
  return null;
}

let clerkJwksUrl = "";
let clerkJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getClerkJwks(env: Env): ReturnType<typeof createRemoteJWKSet> {
  if (!clerkJwks || clerkJwksUrl !== env.CLERK_JWKS_URL) {
    clerkJwks = createRemoteJWKSet(new URL(env.CLERK_JWKS_URL));
    clerkJwksUrl = env.CLERK_JWKS_URL;
  }
  return clerkJwks;
}

export async function authenticate(request: Request, env: Env): Promise<AuthContext | null> {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(header);

  // Браузер не может слать заголовки на WS-upgrade — берём токен из ?token= как fallback
  const queryToken = new URL(request.url).searchParams.get("token");
  const token = match ? match[1] : queryToken;
  if (!token) return null;

  let payload: JWTPayload;
  try {
    ({ payload } = await jwtVerify(token, getClerkJwks(env), { issuer: env.CLERK_ISSUER }));
  } catch (error) {
    const logger = createLogger();
    logger.error("Invalid Clerk token", { error: String(error) });
    return null;
  }

  if (!isClerkPayload(payload)) return null;

  const orgId = extractOrgClaim(payload);
  if (!orgId) {
    return { userId: payload.sub, orgId: `user:${payload.sub}` };
  }
  return { userId: payload.sub, orgId };
}

export async function authMiddleware(c: Context<{ Bindings: Env; Variables: { auth: AuthContext } }>, next: Next) {
  const auth = await authenticate(c.req.raw, c.env);
  if (!auth) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  c.set("auth", auth);
  await next();
}
