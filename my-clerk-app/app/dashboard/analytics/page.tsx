'use client'

import { useTranslations } from 'next-intl'
import { useStats } from '@/hooks/use-stats'
import type { ChatStatus } from '@/types'

const STATUS_COLORS: Record<ChatStatus, string> = {
  new:        '#00e5ff',
  processing: '#f5a623',
  resolved:   '#00c48c',
  closed:     '#6b7a90',
  escalated:  '#ff4d6a',
}

function StatCard({ label, value, sub }: { label: string; value: number | string; sub?: string }) {
  return (
    <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5">
      <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-2">{label}</p>
      <p className="font-mono text-3xl font-bold text-[var(--kr-text)]">{value}</p>
      {sub && <p className="font-mono text-[10px] text-[var(--kr-text-3)] mt-1">{sub}</p>}
    </div>
  )
}

function BarRow({ label, value, max, color }: { label: string; value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0
  return (
    <div className="flex items-center gap-3">
      <span className="font-mono text-[10px] text-[var(--kr-text-3)] w-24 shrink-0 truncate">{label}</span>
      <div className="flex-1 h-1.5 bg-[var(--kr-border)] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: `${pct}%`, backgroundColor: color }}
        />
      </div>
      <span className="font-mono text-[10px] text-[var(--kr-text)] w-6 text-right">{value}</span>
    </div>
  )
}

export default function AnalyticsPage() {
  const t = useTranslations('analytics')
  const { data: stats, isLoading, isError } = useStats()

  const STATUS_KEYS: ChatStatus[] = ['new', 'processing', 'resolved', 'closed', 'escalated']
  const STATUS_LABELS: Record<ChatStatus, string> = {
    new:        t('statusNew'),
    processing: t('statusProcessing'),
    resolved:   t('statusResolved'),
    closed:     t('statusClosed'),
    escalated:  t('statusEscalated'),
  }

  if (isLoading) {
    return (
      <div className="p-8 space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-28 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-48 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    )
  }

  if (isError || !stats) {
    return (
      <div className="p-8">
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-8 text-center">
          <p className="font-mono text-xs text-[#ff4d6a] mb-1">{t('loadError')}</p>
          <p className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('backendHint')}</p>
        </div>
      </div>
    )
  }

  const totalStatus   = Object.values(stats.byStatus).reduce((a, b) => a + (b ?? 0), 0)
  const maxCategory   = Math.max(...Object.values(stats.byCategory), 1)
  const resolvedCount = stats.byStatus.resolved ?? 0
  const resolvedRate  = totalStatus > 0 ? Math.round((resolvedCount / totalStatus) * 100) : 0
  const escalatedCount = stats.byStatus.escalated ?? 0

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] uppercase tracking-widest">{t('title')}</h1>
        <span className="font-mono text-[9px] text-[var(--kr-text-3)]">{t('live')}</span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label={t('totalChats')} value={stats.total}       sub={t('allTime')} />
        <StatCard label={t('today')}      value={stats.today}       sub={t('newChats')} />
        <StatCard label={t('resolvedRate')} value={`${resolvedRate}%`} sub={t('resolvedSub', { count: resolvedCount })} />
        <StatCard label={t('escalated')}  value={escalatedCount}    sub={t('needAttention')} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5">
          <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-4">{t('byStatus')}</p>
          <div className="space-y-3">
            {STATUS_KEYS.map((s) => (
              <BarRow
                key={s}
                label={STATUS_LABELS[s]}
                value={stats.byStatus[s] ?? 0}
                max={totalStatus}
                color={STATUS_COLORS[s]}
              />
            ))}
          </div>
        </div>

        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5">
          <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-4">{t('byCategory')}</p>
          {Object.keys(stats.byCategory).length === 0 ? (
            <p className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('noCategoryData')}</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats.byCategory)
                .sort(([, a], [, b]) => b - a)
                .map(([cat, count]) => (
                  <BarRow key={cat} label={cat} value={count} max={maxCategory} color="#00e5ff" />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
