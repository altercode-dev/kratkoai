import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { SignJWT, exportJWK, generateKeyPair, type KeyObject } from "jose";
import {
  KeycloakIdentityProvider,
  resetJwksCache,
} from "../src/adapters/keycloak/keycloak-identity";

const BASE_URL = "https://auth.kratko.ai";
const REALM = "kratkoai";
const ISSUER = `${BASE_URL}/realms/${REALM}`;
const JWKS_URL = `${ISSUER}/protocol/openid-connect/certs`;
const KID = "test-key-1";

let privateKey: KeyObject | CryptoKey;
let jwks: { keys: unknown[] };

/**
 * Real RSA keys and real signatures. Verification is the whole job of this
 * adapter, so stubbing the crypto would leave nothing meaningful under test —
 * only the JWKS endpoint is faked.
 */
async function setupKeys() {
  const pair = await generateKeyPair("RS256", { extractable: true });
  privateKey = pair.privateKey;
  const publicJwk = await exportJWK(pair.publicKey);
  jwks = { keys: [{ ...publicJwk, kid: KID, alg: "RS256", use: "sig" }] };
}

interface TokenOptions {
  sub?: string;
  issuer?: string;
  audience?: string;
  expiresIn?: string;
  claims?: Record<string, unknown>;
  signWith?: KeyObject | CryptoKey;
}

async function mintToken(options: TokenOptions = {}): Promise<string> {
  const jwt = new SignJWT({ ...(options.claims ?? {}) })
    .setProtectedHeader({ alg: "RS256", kid: KID })
    .setSubject(options.sub ?? "user-123")
    .setIssuedAt()
    .setIssuer(options.issuer ?? ISSUER)
    .setExpirationTime(options.expiresIn ?? "5m");

  if (options.audience) jwt.setAudience(options.audience);

  return jwt.sign(options.signWith ?? privateKey);
}

beforeEach(async () => {
  await setupKeys();
  resetJwksCache();
  vi.stubGlobal("fetch", async (url: string) => {
    if (String(url) === JWKS_URL) {
      return new Response(JSON.stringify(jwks), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response("not found", { status: 404 });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  resetJwksCache();
});

describe("KeycloakIdentityProvider", () => {
  const provider = () => new KeycloakIdentityProvider({ baseUrl: BASE_URL, realm: REALM });

  describe("verification", () => {
    it("accepts a correctly signed token", async () => {
      const token = await mintToken({ sub: "user-abc", claims: { organization: "org-1" } });

      expect(await provider().verifyToken(token)).toEqual({
        userId: "user-abc",
        orgId: "org-1",
      });
    });

    it("rejects an expired token", async () => {
      const token = await mintToken({ expiresIn: "-1m" });
      expect(await provider().verifyToken(token)).toBeNull();
    });

    it("rejects a token from another issuer", async () => {
      const token = await mintToken({ issuer: "https://evil.example/realms/kratkoai" });
      expect(await provider().verifyToken(token)).toBeNull();
    });

    it("rejects a token signed by an unknown key", async () => {
      const attacker = await generateKeyPair("RS256", { extractable: true });
      const token = await mintToken({ signWith: attacker.privateKey });
      expect(await provider().verifyToken(token)).toBeNull();
    });

    it("rejects a malformed token", async () => {
      expect(await provider().verifyToken("not-a-jwt")).toBeNull();
    });

    it("rejects a token with no subject", async () => {
      const token = await new SignJWT({ organization: "org-1" })
        .setProtectedHeader({ alg: "RS256", kid: KID })
        .setIssuedAt()
        .setIssuer(ISSUER)
        .setExpirationTime("5m")
        .sign(privateKey);

      expect(await provider().verifyToken(token)).toBeNull();
    });

    it("fetches JWKS internally while validating the public issuer", async () => {
      // Behind a proxy the public hostname often does not resolve from inside
      // the network. The issuer must still be the public one, because that is
      // what Keycloak puts in the token.
      const internal = "http://keycloak:8080";
      vi.stubGlobal("fetch", async (url: string) => {
        if (String(url) === `${internal}/realms/${REALM}/protocol/openid-connect/certs`) {
          return new Response(JSON.stringify(jwks), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        // The public address is deliberately unreachable here.
        throw new TypeError("fetch failed");
      });

      const provider = new KeycloakIdentityProvider({
        baseUrl: BASE_URL,
        internalUrl: internal,
        realm: REALM,
      });

      const token = await mintToken({ sub: "u1", claims: { organization: "org-1" } });
      expect(await provider.verifyToken(token)).toEqual({ userId: "u1", orgId: "org-1" });
    });

    it("tolerates a trailing slash on the base URL", async () => {
      const token = await mintToken({ claims: { organization: "org-1" } });
      const withSlash = new KeycloakIdentityProvider({
        baseUrl: `${BASE_URL}/`,
        realm: REALM,
      });

      expect(await withSlash.verifyToken(token)).toEqual({
        userId: "user-123",
        orgId: "org-1",
      });
    });
  });

  describe("audience", () => {
    it("accepts a matching audience when one is configured", async () => {
      const token = await mintToken({ audience: "kratkoai-api", claims: { organization: "o" } });
      const strict = new KeycloakIdentityProvider({
        baseUrl: BASE_URL,
        realm: REALM,
        audience: "kratkoai-api",
      });

      expect(await strict.verifyToken(token)).not.toBeNull();
    });

    it("rejects a token minted for a different client", async () => {
      // Without an audience check, any client in the realm can mint a token
      // this API would accept.
      const token = await mintToken({ audience: "some-other-client" });
      const strict = new KeycloakIdentityProvider({
        baseUrl: BASE_URL,
        realm: REALM,
        audience: "kratkoai-api",
      });

      expect(await strict.verifyToken(token)).toBeNull();
    });

    it("ignores the audience when none is configured", async () => {
      const token = await mintToken({ audience: "anything", claims: { organization: "o" } });
      expect(await provider().verifyToken(token)).not.toBeNull();
    });
  });

  describe("organisation claim", () => {
    // Keycloak renders this claim differently depending on how the mapper is
    // configured; all of these shapes occur in practice.
    it.each([
      ["a bare string", "org-1", "org-1"],
      ["a list of names", ["org-1", "org-2"], "org-1"],
      ["an object with an id", { id: "org-1" }, "org-1"],
      ["an object keyed by alias", { acme: { id: "org-1" } }, "org-1"],
      ["an alias with no id", { acme: {} }, "acme"],
    ])("reads %s", async (_name, claim, expected) => {
      const token = await mintToken({ claims: { organization: claim } });
      expect((await provider().verifyToken(token))?.orgId).toBe(expected);
    });

    it("reads a custom claim name when configured", async () => {
      const token = await mintToken({ claims: { tenant: "org-9" } });
      const custom = new KeycloakIdentityProvider({
        baseUrl: BASE_URL,
        realm: REALM,
        orgClaim: "tenant",
      });

      expect((await custom.verifyToken(token))?.orgId).toBe("org-9");
    });

    it("still accepts Clerk-style claims during the frontend migration", async () => {
      const token = await mintToken({ claims: { org_id: "org-legacy" } });
      expect((await provider().verifyToken(token))?.orgId).toBe("org-legacy");
    });

    it("gives a user with no organisation a tenant of their own", async () => {
      const token = await mintToken({ sub: "solo-user" });
      expect(await provider().verifyToken(token)).toEqual({
        userId: "solo-user",
        orgId: "user:solo-user",
      });
    });

    it("ignores empty claim values", async () => {
      const token = await mintToken({ sub: "u1", claims: { organization: "", org_id: [] } });
      expect((await provider().verifyToken(token))?.orgId).toBe("user:u1");
    });
  });
});
