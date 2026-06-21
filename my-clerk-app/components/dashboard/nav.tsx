'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import { UserButton } from '@clerk/nextjs'
import { useStore } from '@/stores/ui'
import { CommandPalette } from './command-palette'

const tabs = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Analytics', href: '/dashboard/analytics' },
  { label: 'Knowledge', href: '/dashboard/knowledge' },
  { label: 'Settings', href: '/dashboard/settings' },
]

export function Nav() {
  const pathname = usePathname()
  const { setCommandPaletteOpen, hasUnread, setHasUnread } = useStore()

  useEffect(() => {
    if (pathname === '/dashboard') setHasUnread(false)
  }, [pathname, setHasUnread])

  return (
    <>
    <nav
      className="flex items-center justify-between px-7 h-14 border-b border-[#1f2533] bg-[#111318]/95 backdrop-blur sticky top-0 z-50"
      role="navigation"
    >
      <span className="font-mono text-xs font-bold tracking-widest uppercase text-[#00e5ff]">
        KratkoAI
      </span>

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
              role="tab"
              aria-selected={active}
              className={`relative font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-md transition-all ${
                active
                  ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                  : 'text-[#8892a4] hover:text-[#e8eaf2] hover:bg-[#181c24]'
              }`}
            >
              {tab.label}
              {showDot && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#00e5ff]" aria-label="New activity" />
              )}
            </Link>
          )
        })}
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={() => setCommandPaletteOpen(true)}
          className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md border border-[#1f2533] text-[#6b7a90] hover:text-[#e8eaf2] hover:border-[#2a3040] transition-colors text-[10px] font-mono"
          aria-label="Open command palette"
        >
          <span>Search</span>
          <kbd className="text-[9px] border border-[#1f2533] rounded px-1">⌘K</kbd>
        </button>
        <UserButton />
      </div>
    </nav>
    <CommandPalette />
    </>
  )
}
