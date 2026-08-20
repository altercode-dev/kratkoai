'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

const CONSENT_KEY = 'kr-cookie-consent'

export function CookieConsent() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    try {
      if (!localStorage.getItem(CONSENT_KEY)) setShow(true)
    } catch {
      /* localStorage blocked — don't show */
    }
  }, [])

  if (!show) return null

  function decide(value: 'accepted' | 'declined') {
    try {
      localStorage.setItem(CONSENT_KEY, value)
    } catch {
      /* ignore */
    }
    setShow(false)
  }

  return (
    <div
      role="dialog"
      aria-label="Cookie consent"
      className="fixed inset-x-3 bottom-3 z-[100] mx-auto max-w-2xl rounded-xl border border-[var(--kr-border)] bg-[var(--kr-surface)]/95 backdrop-blur px-4 py-3 shadow-2xl"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-mono text-[11px] leading-relaxed text-[var(--kr-text-2)]">
          We use essential cookies to keep you signed in and run the dashboard. See our{' '}
          <Link href="/privacy" prefetch={false} className="text-[#00e5ff] underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </p>
        <div className="flex shrink-0 gap-2">
          <button
            onClick={() => decide('declined')}
            className="font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-lg border border-[var(--kr-border)] text-[var(--kr-text-2)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)] transition-colors"
          >
            Decline
          </button>
          <button
            onClick={() => decide('accepted')}
            className="font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 transition-colors"
          >
            Accept
          </button>
        </div>
      </div>
    </div>
  )
}
