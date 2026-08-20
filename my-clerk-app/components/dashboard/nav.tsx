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

  if (!mounted) return <div className="sm:w-7 sm:h-7 w-11 h-11" />

  const isDark = theme === 'dark'
  return (
    <button
      onClick={() => setTheme(isDark ? 'light' : 'dark')}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className="sm:w-7 sm:h-7 w-11 h-11 flex items-center justify-center rounded-md text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors"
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

const NAV_ICONS: Record<string, React.ReactNode> = {
  dashboard: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
    </svg>
  ),
  analytics: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/><line x1="2" y1="20" x2="22" y2="20"/>
    </svg>
  ),
  knowledge: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/>
    </svg>
  ),
  settings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z"/>
    </svg>
  ),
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
    {/* ── Top bar ─────────────────────────────────────────────── */}
    <nav
      className="flex items-center justify-between px-4 sm:px-7 h-14 border-b border-[var(--kr-border)] bg-[var(--kr-surface)]/95 backdrop-blur sticky top-0 z-50"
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

      {/* Desktop tabs — hidden on mobile */}
      <div className="hidden sm:flex gap-1" role="tablist" aria-label="Main navigation">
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

      <div className="flex items-center gap-1">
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
          className={`sm:w-7 sm:h-7 w-11 h-11 flex items-center justify-center rounded-md transition-colors ${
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
          className="hidden sm:flex items-center gap-1 font-mono text-[9px] text-[var(--kr-text-3)] select-none"
        >
          <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? 'bg-green-400' : 'bg-[var(--kr-text-3)]'}`} />
          {wsConnected ? 'live' : 'offline'}
        </span>
        <ThemeToggle />
        <UserButton />
      </div>
    </nav>

    {/* ── Mobile bottom tab bar ─────────────────────────────── */}
    <nav
      className="sm:hidden fixed bottom-0 left-0 right-0 h-16 bg-[var(--kr-surface)]/95 backdrop-blur border-t border-[var(--kr-border)] z-50 flex items-stretch"
      aria-label="Mobile navigation"
    >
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
            aria-label={t(tab.key)}
            className={`flex-1 flex flex-col items-center justify-center gap-1 relative transition-colors ${
              active
                ? 'text-[var(--kr-accent,#00e5ff)]'
                : 'text-[var(--kr-text-3)]'
            }`}
          >
            {NAV_ICONS[tab.key]}
            <span className="font-mono text-[9px] uppercase tracking-wider">{t(tab.key)}</span>
            {showDot && (
              <span className="absolute top-2 right-1/2 translate-x-3 w-1.5 h-1.5 rounded-full bg-[var(--kr-accent,#00e5ff)]" />
            )}
          </Link>
        )
      })}
    </nav>

    <CommandPalette />
    {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
    </>
  )
}
