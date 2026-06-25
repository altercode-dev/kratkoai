'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { usePathname } from 'next/navigation'
import { useTheme } from 'next-themes'
import { UserButton } from '@clerk/nextjs'
import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'
import { CommandPalette } from './command-palette'
import { ShortcutsModal } from './shortcuts-modal'

function ThemeToggle() {
  const [mounted, setMounted] = useState(false)
  const { theme, setTheme } = useTheme()

  useEffect(() => setMounted(true), [])

  if (!mounted) return <div className="w-7 h-7" />

  const isDark = theme === 'dark'
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="w-7 h-7 flex items-center justify-center rounded-md text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors"
    >
      {isDark ? (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="5"/>
          <line x1="12" y1="1" x2="12" y2="3"/>
          <line x1="12" y1="21" x2="12" y2="23"/>
          <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/>
          <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/>
          <line x1="1" y1="12" x2="3" y2="12"/>
          <line x1="21" y1="12" x2="23" y2="12"/>
          <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/>
          <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/>
        </svg>
      ) : (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>
        </svg>
      )}
    </button>
  )
}

export function Nav() {
  const pathname = usePathname()
  const [shortcutsOpen, setShortcutsOpen] = useState(false)
  const { setCommandPaletteOpen, hasUnread, setHasUnread, focusMode, setFocusMode, wsConnected } = useStore()
  const t = useTranslations('nav')

  const tabs = [
    { key: 'dashboard' as const, href: '/dashboard' },
    { key: 'analytics' as const, href: '/dashboard/analytics' },
    { key: 'knowledge' as const, href: '/dashboard/knowledge' },
    { key: 'settings' as const, href: '/dashboard/settings' },
  ]

  useEffect(() => {
    if (pathname === '/dashboard') setHasUnread(false)
  }, [pathname, setHasUnread])

  // ? key → shortcuts modal
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== '?') return
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return
      e.preventDefault()
      setShortcutsOpen(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // F key → toggle focus mode
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'f' && e.key !== 'F') return
      const active = document.activeElement
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return
      e.preventDefault()
      setFocusMode(!focusMode)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusMode, setFocusMode])

  return (
    <>
    <nav
      className="flex items-center justify-between px-7 h-14 border-b border-[var(--kr-border)] bg-[var(--kr-surface)]/95 backdrop-blur sticky top-0 z-50"
      role="navigation"
    >
      <Link
        href="/dashboard"
        prefetch={false}
        aria-label="Go to dashboard"
        className="font-mono text-xs font-bold tracking-widest uppercase hover:opacity-80 transition-opacity"
        style={{ color: 'var(--kr-accent, #00e5ff)' }}
      >
        KratkoAI
      </Link>

      <div className="flex gap-1" role="tablist" aria-label="Main navigation">
        {tabs.map((tab) => {
          const active =
            tab.href === '/dashboard'
              ? pathname === '/dashboard'
              : pathname.startsWith(tab.href)
          const showDot = tab.href === '/dashboard' && hasUnread && !active
          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch={false}
              role="tab"
              aria-selected={active}
              className={`relative font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-md transition-all ${
                active
                  ? 'text-[var(--kr-accent,#00e5ff)] bg-[var(--kr-accent,#00e5ff)]/10'
                  : 'text-[var(--kr-text-2)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
              }`}
            >
              {t(tab.key)}
              {showDot && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[var(--kr-accent,#00e5ff)]" aria-label="New activity" />
              )}
            </Link>
          )
        })}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md border border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)] transition-colors text-[10px] font-mono"
          aria-label="Open command palette"
        >
          <span>{t('search')}</span>
          <kbd className="text-[9px] border border-[var(--kr-border)] rounded px-1">⌘K</kbd>
        </button>

        {/* Focus mode toggle */}
        <button
          onClick={() => setFocusMode(!focusMode)}
          aria-label={focusMode ? 'Exit focus mode' : 'Enter focus mode (F)'}
          title={focusMode ? 'Exit focus mode' : 'Focus mode (F)'}
          className={`w-7 h-7 flex items-center justify-center rounded-md transition-colors ${
            focusMode
              ? 'text-[var(--kr-accent,#00e5ff)] bg-[var(--kr-accent,#00e5ff)]/10'
              : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
          }`}
        >
          {focusMode ? (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 00-2 2v3"/><path d="M21 8V5a2 2 0 00-2-2h-3"/>
              <path d="M3 16v3a2 2 0 002 2h3"/><path d="M16 21h3a2 2 0 002-2v-3"/>
            </svg>
          ) : (
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 00-2 2v3m18 0V5a2 2 0 00-2-2h-3m0 18h3a2 2 0 002-2v-3M3 16v3a2 2 0 002 2h3"/>
            </svg>
          )}
        </button>

        <span
          title={wsConnected ? 'Live — connected' : 'Disconnected'}
          aria-label={wsConnected ? 'Live connection active' : 'No live connection'}
          className="flex items-center gap-1 font-mono text-[9px] text-[var(--kr-text-3)] select-none"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-green-400' : 'bg-[var(--kr-text-3)]'}`} />
          {wsConnected ? 'live' : 'offline'}
        </span>
        <ThemeToggle />
        <UserButton />
      </div>
    </nav>
    <CommandPalette />
    {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
    </>
  )
}
