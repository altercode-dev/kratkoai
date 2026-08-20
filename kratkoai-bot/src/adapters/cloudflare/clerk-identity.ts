import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { IdentityProvider } from "../../ports";
import { AuthContext } from "../../types/env";
import { createLogger } from "../../utils/logger";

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

// Module-scoped so the key set survives across requests in the same isolate.
// A per-instance cache would refetch JWKS on every request.
let cachedJwksUrl = "";
let cachedJwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(jwksUrl: string): ReturnType<typeof createRemoteJWKSet> {
  if (!cachedJwks || cachedJwksUrl !== jwksUrl) {
    cachedJwks = createRemoteJWKSet(new URL(jwksUrl));
    cachedJwksUrl = jwksUrl;
  }
  return cachedJwks;
}

/**
 * Clerk implementation of the identity port.
 *
 * COMPLIANCE: Clerk stores user personal data on US infrastructure, which
 * fails 152-FZ localisation regardless of where this API runs. The Keycloak
 * adapter replaces this one — the port keeps that swap to a single file here
 * plus the container wiring.
 */
export class ClerkIdentityProvider implements IdentityProvider {
  constructor(
    private issuer: string,
    private jwksUrl: string,
  ) {}

  async verifyToken(token: string): Promise<AuthContext | null> {
    let payload: JWTPayload;
    try {
      ({ payload } = await jwtVerify(token, getJwks(this.jwksUrl), {
        issuer: this.issuer,
      }));
    } catch (error) {
      createLogger().error("Invalid Clerk token", { error: String(error) });
      return null;
    }

    if (!isClerkPayload(payload)) return null;

    const orgId = extractOrgClaim(payload);
    if (!orgId) {
      return { userId: payload.sub, orgId: `user:${payload.sub}` };
    }
    return { userId: payload.sub, orgId };
  }
}
