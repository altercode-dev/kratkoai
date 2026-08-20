/**
 * Identity provider port.
 *
 * Backed by Clerk today, self-hosted Keycloak after the migration.
 *
 * NOTE: Clerk stores user personal data on US infrastructure, which fails
 * 152-FZ data localisation independently of where this API runs. This port
 * exists so the swap touches one adapter rather than every route.
 */

import { AuthContext } from "../types/env";

export interface IdentityProvider {
  /**
   * Verify a bearer token and resolve it to a caller.
   * Returns null for any invalid, expired, or unverifiable token —
   * implementations must not throw for ordinary auth failures.
   */
  verifyToken(token: string): Promise<AuthContext | null>;
}
