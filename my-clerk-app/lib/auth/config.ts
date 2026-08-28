import type { UserManagerSettings } from 'oidc-client-ts'

/**
 * Keycloak OIDC configuration, replacing Clerk.
 *
 * Clerk stored user names, emails, organisation membership and sessions on US
 * infrastructure, which fails 152-FZ data localisation regardless of where the
 * API runs. Keycloak is self-hosted alongside the rest of the stack.
 *
 * The dashboard is a static export with no server, so this is an
 * Authorization Code + PKCE flow run entirely in the browser — the same shape
 * Clerk used, without a backend session.
 */

const authority = process.env.NEXT_PUBLIC_KEYCLOAK_URL ?? ''
const realm = process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? ''
const clientId = process.env.NEXT_PUBLIC_KEYCLOAK_CLIENT_ID ?? 'kratkoai-dashboard'

export const AUTH_CALLBACK_PATH = '/auth/callback'

export function isAuthConfigured(): boolean {
  return Boolean(authority && realm)
}

/** Where Keycloak sends the browser back to. Resolved at call time so the
 *  same build works across preview and production origins. */
function redirectUri(path = AUTH_CALLBACK_PATH): string {
  if (typeof window === 'undefined') return path
  return `${window.location.origin}${path}`
}

export function oidcSettings(): UserManagerSettings {
  return {
    authority: `${authority.replace(/\/+$/, '')}/realms/${realm}`,
    client_id: clientId,
    redirect_uri: redirectUri(),
    post_logout_redirect_uri: typeof window === 'undefined' ? '/' : window.location.origin,
    response_type: 'code',
    // `organization` is required, not decorative. Keycloak only emits the
    // organization claim when that scope is requested, and without the claim
    // every user falls back to a private `user:{sub}` tenant — they log in
    // successfully and see an empty dashboard, with nothing to indicate why.
    scope: 'openid profile email organization',

    // Refresh silently in the background rather than bouncing the user to
    // Keycloak mid-session.
    automaticSilentRenew: true,

  }
}

/**
 * Strip the code and state parameters once the exchange completes, so a
 * refresh does not replay a spent authorization code. This is a
 * react-oidc-context provider prop, not an oidc-client-ts setting.
 */
export function onSigninCallback(): void {
  window.history.replaceState({}, document.title, window.location.pathname)
}

/** Keycloak's registration page, for the sign-up route. */
export function registrationUrl(): string {
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'openid profile email organization',
    redirect_uri: redirectUri(),
  })
  const base = `${authority.replace(/\/+$/, '')}/realms/${realm}`
  return `${base}/protocol/openid-connect/registrations?${params.toString()}`
}
