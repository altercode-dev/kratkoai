'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { UserButton } from '@clerk/nextjs'

const tabs = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Analytics', href: '/dashboard/analytics' },
  { label: 'Knowledge', href: '/dashboard/knowledge' },
  { label: 'Settings', href: '/dashboard/settings' },
]

export function Nav() {
  const pathname = usePathname()

  return (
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
          return (
            <Link
              key={tab.href}
              href={tab.href}
              role="tab"
              aria-selected={active}
              className={`font-mono text-[10px] uppercase tracking-wider px-3 py-1.5 rounded-md transition-all ${
                active
                  ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                  : 'text-[#8892a4] hover:text-[#e8eaf2] hover:bg-[#181c24]'
              }`}
            >
              {tab.label}
            </Link>
          )
        })}
      </div>

      <UserButton />
    </nav>
  )
}
