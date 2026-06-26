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
      <aside className="w-48 shrink-0 border-r border-[var(--kr-border)] bg-[var(--kr-surface)] pt-6">
        <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] px-5 mb-3">{t('title')}</p>
        <nav className="flex flex-col gap-0.5 px-2">
          {TABS.map((tab) => {
            const active = pathname === tab.href
            return (
              <Link
                key={tab.href}
                href={tab.href}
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
      <div className="flex-1 overflow-y-auto">{children}</div>
    </div>
  )
}
