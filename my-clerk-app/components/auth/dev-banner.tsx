'use client'

import { DEV_AUTH } from '@/lib/auth/hooks'

/**
 * Renders only when NEXT_PUBLIC_DEV_AUTH=true.
 *
 * An authentication bypass that looks like a normal build is how one reaches
 * production. This makes it impossible to miss.
 */
export function DevAuthBanner() {
  if (!DEV_AUTH) return null

  return (
    <div
      role="status"
      className="flex items-center justify-center gap-2 bg-amber-500 px-4 py-1.5 text-center text-xs font-semibold text-black"
    >
      <span aria-hidden>⚠</span>
      Режим разработки — аутентификация отключена. Не для production.
    </div>
  )
}
