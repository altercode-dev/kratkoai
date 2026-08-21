'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth as useOidcAuth } from 'react-oidc-context'

/**
 * Where Keycloak returns after sign-in.
 *
 * react-oidc-context performs the code exchange automatically on mount; this
 * page only reports progress and forwards the user once a session exists.
 */
export default function AuthCallbackPage() {
  const oidc = useOidcAuth()
  const router = useRouter()

  useEffect(() => {
    if (oidc.isAuthenticated) router.replace('/dashboard')
  }, [oidc.isAuthenticated, router])

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0a0c10] text-white">
      {oidc.error ? (
        <>
          <p className="text-lg font-medium">Не удалось выполнить вход</p>
          <p className="max-w-md text-center text-sm text-white/60">{oidc.error.message}</p>
          <button
            onClick={() => router.replace('/sign-in')}
            className="rounded-md bg-white/10 px-4 py-2 text-sm hover:bg-white/20"
          >
            Попробовать снова
          </button>
        </>
      ) : (
        <p className="text-sm text-white/60">Выполняется вход…</p>
      )}
    </div>
  )
}
