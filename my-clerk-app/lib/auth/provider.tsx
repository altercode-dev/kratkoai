'use client'

import { AuthProvider as OidcProvider } from 'react-oidc-context'
import { WebStorageStateStore } from 'oidc-client-ts'
import { useMemo } from 'react'
import { oidcSettings, isAuthConfigured, onSigninCallback } from './config'

/**
 * Wraps the app in the OIDC session, replacing ClerkProvider.
 *
 * Rendering this on the server would touch window, and the dashboard is a
 * static export, so everything below is client-only.
 */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const settings = useMemo(() => {
    if (!isAuthConfigured()) return null
    return {
      ...oidcSettings(),
      // sessionStorage rather than the default localStorage, so a session
      // does not outlive the tab on a shared machine.
      userStore:
        typeof window === 'undefined'
          ? undefined
          : new WebStorageStateStore({ store: window.sessionStorage }),
    }
  }, [])

  // Without configuration the app still renders; route guards send the user
  // to sign-in, which reports the misconfiguration rather than looping.
  if (!settings) return <>{children}</>

  return (
    <OidcProvider {...settings} onSigninCallback={onSigninCallback}>
      {children}
    </OidcProvider>
  )
}
