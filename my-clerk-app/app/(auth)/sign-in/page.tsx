'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/lib/auth/hooks'
import { isAuthConfigured } from '@/lib/auth/config'

/**
 * Replaces Clerk's hosted <SignIn /> component.
 *
 * Keycloak owns the credential form, so there is nothing to render here — the
 * page immediately redirects. Passwords never touch this application.
 */
export default function SignInPage() {
  const { isLoaded, isSignedIn, signIn } = useAuth()
  const router = useRouter()
  const configured = isAuthConfigured()

  useEffect(() => {
    if (!configured || !isLoaded) return
    if (isSignedIn) {
      router.replace('/dashboard')
      return
    }
    void signIn()
  }, [configured, isLoaded, isSignedIn, signIn, router])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c10] text-white">
      {configured ? (
        <p className="text-sm text-white/60">Перенаправление на страницу входа…</p>
      ) : (
        // Failing loudly beats an infinite redirect loop against a missing
        // authority.
        <div className="max-w-md text-center">
          <p className="text-lg font-medium">Аутентификация не настроена</p>
          <p className="mt-2 text-sm text-white/60">
            Задайте NEXT_PUBLIC_KEYCLOAK_URL и NEXT_PUBLIC_KEYCLOAK_REALM.
          </p>
        </div>
      )}
    </div>
  )
}
