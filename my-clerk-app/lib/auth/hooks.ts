'use client'

import { useAuth as useOidcAuth } from 'react-oidc-context'
import { useCallback, useMemo } from 'react'
import { registrationUrl } from './config'

/**
 * Auth hooks shaped like the Clerk ones they replace.
 *
 * Keeping `useAuth()` and `useUser()` with the same fields means the twelve
 * call sites across the dashboard change only their import, which keeps this
 * swap reviewable. The shape is Clerk's; nothing behind it is.
 */

export interface AuthState {
  /** False until the OIDC session has been restored or ruled out. */
  isLoaded: boolean
  isSignedIn: boolean
  /** Subject claim — the stable user id. */
  userId: string | null
  /** Organisation the user is acting for, or null when they have none. */
  orgId: string | null
  /** Access token for the API, or null when signed out. */
  getToken: () => Promise<string | null>
  signIn: () => Promise<void>
  signUp: () => void
  signOut: () => Promise<void>
}

/** Keycloak renders organisation membership in several shapes; mirror the
 *  backend's reading of it so both agree on the tenant. */
function readOrgClaim(profile: Record<string, unknown> | undefined): string | null {
  if (!profile) return null

  for (const key of ['organization', 'org_id', 'organization_id', 'orgId']) {
    const value = profile[key]

    if (typeof value === 'string' && value) return value

    if (Array.isArray(value)) {
      const first = value.find((v) => typeof v === 'string' && v)
      if (typeof first === 'string') return first
    }

    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>
      if (typeof record.id === 'string' && record.id) return record.id

      const [alias, details] = Object.entries(record)[0] ?? []
      if (alias) {
        const nested = (details as Record<string, unknown> | undefined)?.id
        return typeof nested === 'string' && nested ? nested : alias
      }
    }
  }
  return null
}

/**
 * Local development bypass.
 *
 * Build-time constant, so the branch below is fixed for a given bundle and
 * hook order never changes. Enabled only by NEXT_PUBLIC_DEV_AUTH=true, which
 * the production pipeline never sets — and when it is on, the dashboard
 * renders a banner saying so, because an invisible auth bypass is exactly the
 * kind of thing that ships by accident.
 */
export const DEV_AUTH = process.env.NEXT_PUBLIC_DEV_AUTH === 'true'

const DEV_SESSION = {
  userId: 'dev-user',
  orgId: 'dev-org',
  token: 'dev-token',
  fullName: 'Разработчик',
  email: 'dev@kratko.ai',
}

function useDevAuth(): AuthState {
  return useMemo(
    () => ({
      isLoaded: true,
      isSignedIn: true,
      userId: DEV_SESSION.userId,
      orgId: DEV_SESSION.orgId,
      getToken: async () => DEV_SESSION.token,
      signIn: async () => {},
      signUp: () => {},
      signOut: async () => {},
    }),
    [],
  )
}

function useDevUser(): { isLoaded: boolean; isSignedIn: boolean; user: AuthUser | null } {
  return useMemo(
    () => ({
      isLoaded: true,
      isSignedIn: true,
      user: {
        id: DEV_SESSION.userId,
        firstName: DEV_SESSION.fullName,
        lastName: null,
        fullName: DEV_SESSION.fullName,
        primaryEmailAddress: { emailAddress: DEV_SESSION.email },
        imageUrl: null,
        initials: 'DEV',
      },
    }),
    [],
  )
}

function useOidcBackedAuth(): AuthState {
  const oidc = useOidcAuth()

  const getToken = useCallback(async () => {
    // react-oidc-context renews in the background; reading through the user
    // means a token refreshed mid-session is picked up here.
    return oidc.user?.access_token ?? null
  }, [oidc.user])

  const signIn = useCallback(async () => {
    await oidc.signinRedirect()
  }, [oidc])

  const signUp = useCallback(() => {
    window.location.href = registrationUrl()
  }, [])

  const signOut = useCallback(async () => {
    // End the Keycloak session too, not just the local one — otherwise the
    // next sign-in silently reuses the old session and looks like a no-op.
    await oidc.signoutRedirect()
  }, [oidc])

  return useMemo(
    () => ({
      isLoaded: !oidc.isLoading,
      isSignedIn: oidc.isAuthenticated,
      userId: oidc.user?.profile?.sub ?? null,
      orgId: readOrgClaim(oidc.user?.profile as Record<string, unknown> | undefined),
      getToken,
      signIn,
      signUp,
      signOut,
    }),
    [oidc.isLoading, oidc.isAuthenticated, oidc.user, getToken, signIn, signUp, signOut],
  )
}

/**
 * Deliberately mirrors Clerk's user shape, including the nested
 * `primaryEmailAddress.emailAddress`. It is not the shape I would design, but
 * matching it keeps the twelve call sites untouched and this swap reviewable.
 * Worth flattening later, as its own change.
 */
export interface AuthUser {
  id: string
  firstName: string | null
  lastName: string | null
  fullName: string | null
  primaryEmailAddress: { emailAddress: string } | null
  imageUrl: string | null
  initials: string
}

function useOidcBackedUser(): { isLoaded: boolean; isSignedIn: boolean; user: AuthUser | null } {
  const oidc = useOidcAuth()
  const profile = oidc.user?.profile

  const user = useMemo<AuthUser | null>(() => {
    if (!profile?.sub) return null

    const fullName = profile.name ?? profile.preferred_username ?? null
    const email = profile.email ?? null

    return {
      id: profile.sub,
      firstName: profile.given_name ?? null,
      lastName: profile.family_name ?? null,
      fullName,
      primaryEmailAddress: email ? { emailAddress: email } : null,
      imageUrl: typeof profile.picture === 'string' ? profile.picture : null,
      initials: initialsFrom(fullName, email),
    }
  }, [profile])

  return { isLoaded: !oidc.isLoading, isSignedIn: oidc.isAuthenticated, user }
}

export const useAuth = DEV_AUTH ? useDevAuth : useOidcBackedAuth
export const useUser = DEV_AUTH ? useDevUser : useOidcBackedUser

function initialsFrom(fullName: string | null, email: string | null): string {
  const source = fullName?.trim() || email?.split('@')[0] || ''
  if (!source) return '?'

  const parts = source.split(/[\s._-]+/).filter(Boolean)
  const letters = parts.length > 1 ? `${parts[0][0]}${parts[1][0]}` : source.slice(0, 2)
  return letters.toUpperCase()
}
