'use client'

import { useEffect } from 'react'
import { useAuth } from '@/lib/auth/hooks'
import { isAuthConfigured } from '@/lib/auth/config'

/**
 * Replaces Clerk's hosted <SignUp /> component with Keycloak's registration
 * page. Whether self-registration is enabled at all is a realm setting, not
 * an application one.
 */
export default function SignUpPage() {
  const { signUp } = useAuth()
  const configured = isAuthConfigured()

  useEffect(() => {
    if (configured) signUp()
  }, [configured, signUp])

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#0a0c10] text-white">
      {configured ? (
        <p className="text-sm text-white/60">Перенаправление на страницу регистрации…</p>
      ) : (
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
