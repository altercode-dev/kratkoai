import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import type { IdentityProvider } from "../../ports";
import { AuthContext } from "../../types/env";
import { createLogger } from "../../utils/logger";

/**
 * Keycloak implementation of the identity port, replacing Clerk.
 *
 * Clerk stores user names, email addresses, organisation membership and
 * sessions on US infrastructure, which fails 152-FZ data localisation
 * regardless of where this API runs — see docs/MIGRATION_FINDINGS.md
 * finding 3. Keycloak is self-hosted, so that data stays in-region.
 *
 * Verification is standard OIDC: fetch the realm's JWKS and check the
 * signature, issuer, expiry and — when configured — the audience.
 */

export interface KeycloakConfig {
  /**
   * Public base URL, e.g. https://auth.kratko.ai
   *
   * This defines the expected `iss` claim, so it must match what Keycloak
   * puts in the tokens users actually receive.
   */
  baseUrl: string;
  /**
   * Where this service reaches Keycloak, when that differs from the public
   * address — a container network name, say, or an internal load balancer.
   * Defaults to baseUrl.
   *
   * The two are separate because the issuer is a public identity while JWKS
   * retrieval is a network call. Deriving both from one value forces the API
   * to route out through the public address and back, which fails outright
   * whenever the public name does not resolve internally.
   */
  internalUrl?: string;
  realm: string;
  /**
   * Expected `aud`. Optional but recommended: without it a token minted for
   * any client in the realm is accepted by this API.
   */
  audience?: string;
  /**
   * Claim carrying organisation membership. Keycloak's Organizations feature
   * uses `organization`; a custom mapper may use something else.
   */
  orgClaim?: string;
}

/**
 * Claim names accepted for organisation membership.
 *
 * The Clerk-style names are kept so tokens from either provider resolve while
 * the frontend migrates. Remove them once Clerk is gone.
 */
const FALLBACK_ORG_CLAIMS = ["org_id", "organization_id", "orgId"] as const;

/**
 * Keycloak renders the organisation claim in more than one shape depending on
 * how the mapper is configured: a bare string, a list of names, or an object
 * keyed by organisation alias. All three appear in the wild.
 */
function readOrgClaim(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;

  if (Array.isArray(value)) {
    const first = value.find((v) => typeof v === "string" && v.length > 0);
    return typeof first === "string" ? first : null;
  }

  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;

    // { id: "..." }
    if (typeof record.id === "string" && record.id.length > 0) return record.id;

    // { "acme": { "id": "..." } } — take the first entry, preferring its id.
    const [alias, details] = Object.entries(record)[0] ?? [];
    if (typeof alias === "string" && alias.length > 0) {
      if (details && typeof details === "object") {
        const nested = (details as Record<string, unknown>).id;
        if (typeof nested === "string" && nested.length > 0) return nested;
      }
      return alias;
    }
  }

  return null;
}

// Module-scoped so the key set survives across requests in the same process.
// Rebuilding it per request would refetch JWKS on every call.
const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwks(jwksUrl: string): ReturnType<typeof createRemoteJWKSet> {
  let jwks = jwksCache.get(jwksUrl);
  if (!jwks) {
    jwks = createRemoteJWKSet(new URL(jwksUrl));
    jwksCache.set(jwksUrl, jwks);
  }
  return jwks;
}

/** Test seam: drops cached key sets so a suite can restub fetch. */
export function resetJwksCache(): void {
  jwksCache.clear();
}

export class KeycloakIdentityProvider implements IdentityProvider {
  private issuer: string;
  private jwksUrl: string;
  private orgClaim: string;

  constructor(private config: KeycloakConfig) {
    const publicBase = config.baseUrl.replace(/\/+$/, "");
    const internalBase = (config.internalUrl ?? config.baseUrl).replace(/\/+$/, "");

    // Issuer comes from the public address; JWKS is fetched over whatever
    // route this service actually has.
    this.issuer = `${publicBase}/realms/${config.realm}`;
    this.jwksUrl = `${internalBase}/realms/${config.realm}/protocol/openid-connect/certs`;
    this.orgClaim = config.orgClaim ?? "organization";
  }

  async verifyToken(token: string): Promise<AuthContext | null> {
    let payload: JWTPayload;

    try {
      ({ payload } = await jwtVerify(token, getJwks(this.jwksUrl), {
        issuer: this.issuer,
        ...(this.config.audience ? { audience: this.config.audience } : {}),
      }));
    } catch (error) {
      // Ordinary auth failures — expired, wrong issuer, bad signature — are
      // not exceptional. The port contract is to return null.
      createLogger().error("Invalid Keycloak token", { error: String(error) });
      return null;
    }

    const userId = typeof payload.sub === "string" ? payload.sub : "";
    if (!userId) return null;

    const orgId = this.extractOrgId(payload);

    // A user with no organisation still gets a stable tenant of their own,
    // matching the Clerk adapter's behaviour so single-user accounts keep
    // working through the migration.
    return { userId, orgId: orgId ?? `user:${userId}` };
  }

  private extractOrgId(payload: JWTPayload): string | null {
    const configured = readOrgClaim(payload[this.orgClaim]);
    if (configured) return configured;

    for (const claim of FALLBACK_ORG_CLAIMS) {
      const value = readOrgClaim(payload[claim]);
      if (value) return value;
    }
    return null;
  }
}
