'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useTranslations } from 'next-intl'

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const t = useTranslations('settings')

  const TABS = [
    { label: t('general'),      href: '/dashboard/settings' },
    { label: t('ai'),           href: '/dashboard/settings/ai' },
    { label: t('responses'),    href: '/dashboard/settings/responses' },
    { label: t('integrations'), href: '/dashboard/settings/integrations' },
    { label: t('team'),         href: '/dashboard/settings/team' },
  ]

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left sidebar — desktop only */}
      <aside className="hidden sm:block w-48 shrink-0 border-r border-[var(--kr-border)] bg-[var(--kr-surface)] pt-6">
        <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] px-5 mb-3">{t('title')}</p>
        <nav className="flex flex-col gap-0.5 px-2">
          {TABS.map((tab) => {
            const active = pathname === tab.href
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={false}
                className={`font-mono text-[11px] px-3 py-2 rounded-md transition-colors ${
                  active
                    ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'text-[var(--kr-text-2)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Mobile horizontal sub-nav — mobile only */}
        <nav className="sm:hidden flex overflow-x-auto border-b border-[var(--kr-border)] bg-[var(--kr-surface)] shrink-0 gap-1 px-2 py-2" aria-label="Settings navigation">
          {TABS.map((tab) => {
            const active = pathname === tab.href
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch={false}
                className={`shrink-0 font-mono text-[10px] px-3 py-2 rounded-md transition-colors whitespace-nowrap min-h-[44px] flex items-center ${
                  active
                    ? 'text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'text-[var(--kr-text-2)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
                }`}
              >
                {tab.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  )
}
