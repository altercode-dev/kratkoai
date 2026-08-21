'use client'

import { useEffect, useRef, useState } from 'react'
import { useAuth, useUser } from '@/lib/auth/hooks'

/**
 * Replaces Clerk's <UserButton />.
 *
 * Account management lives in Keycloak's own account console rather than
 * being reimplemented here, so this is an avatar, an identity, and a way out.
 */
export function UserButton() {
  const { user } = useUser()
  const { signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return

    function onPointerDown(event: MouseEvent) {
      if (!ref.current?.contains(event.target as Node)) setOpen(false)
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false)
    }

    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [open])

  if (!user) return null

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={user.fullName ?? 'Аккаунт'}
        className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-[var(--kr-accent,#2F5FE0)] text-xs font-semibold text-white outline-offset-2 focus-visible:outline focus-visible:outline-2"
      >
        {user.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={user.imageUrl} alt="" className="h-full w-full object-cover" />
        ) : (
          user.initials
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 z-50 mt-2 w-56 overflow-hidden rounded-lg border border-white/10 bg-[var(--kr-surface,#161c26)] shadow-lg"
        >
          <div className="border-b border-white/10 px-3 py-2.5">
            <p className="truncate text-sm font-medium text-[var(--kr-text,#fff)]">
              {user.fullName ?? 'Пользователь'}
            </p>
            {user.primaryEmailAddress && (
              <p className="truncate text-xs text-white/50">
                {user.primaryEmailAddress.emailAddress}
              </p>
            )}
          </div>

          <button
            type="button"
            role="menuitem"
            onClick={() => void signOut()}
            className="w-full px-3 py-2.5 text-left text-sm text-[var(--kr-text,#fff)] hover:bg-white/5"
          >
            Выйти
          </button>
        </div>
      )}
    </div>
  )
}
