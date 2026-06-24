'use client'

import { useTranslations } from 'next-intl'
import { useStats } from '@/hooks/use-stats'

export function StatsSidebar({ onCollapse }: { onCollapse?: () => void }) {
  const t = useTranslations('stats')
  const { data: stats, isLoading } = useStats()

  return (
    <div className="p-5 space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-mono text-[10px] uppercase tracking-widest text-[var(--kr-text-3)]">
          {t('title')}
        </h2>
        {onCollapse && (
          <button
            onClick={onCollapse}
            title="Collapse stats"
            aria-label="Collapse stats"
            className="font-mono text-[var(--kr-text-3)] hover:text-[var(--kr-text)] transition-colors text-xs leading-none px-1"
          >
            ›
          </button>
        )}
      </div>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-[var(--kr-surface-2)] rounded-md animate-pulse" />
          ))}
        </div>
      )}

      {stats && (
        <>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label={t('total')} value={stats.total} />
            <StatCard label={t('today')} value={stats.today} accent />
          </div>

          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-3">
              {t('byStatus')}
            </h3>
            <div className="space-y-1.5">
              {Object.entries(stats.byStatus).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center">
                  <span className="font-mono text-[11px] text-[var(--kr-text-2)] capitalize">{status}</span>
                  <span className="font-mono text-xs font-bold text-[var(--kr-text)]">{count}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-3">
              {t('byCategory')}
            </h3>
            <div className="space-y-1.5">
              {Object.entries(stats.byCategory).map(([cat, count]) => (
                <div key={cat} className="flex justify-between items-center">
                  <span className="font-mono text-[11px] text-[var(--kr-text-2)] truncate max-w-[160px]">{cat}</span>
                  <span className="font-mono text-xs font-bold text-[var(--kr-text)]">{count}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  )
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <div className="bg-[var(--kr-surface-2)] rounded-md p-3 border border-[var(--kr-border)]">
      <div className={`font-mono text-2xl font-bold ${accent ? 'text-[#00e5ff]' : 'text-[var(--kr-text)]'}`}>
        {value}
      </div>
      <div className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mt-0.5">
        {label}
      </div>
    </div>
  )
}
