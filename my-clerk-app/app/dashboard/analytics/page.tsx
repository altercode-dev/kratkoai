'use client'

import { useStats } from '@/hooks/use-stats'
import type { ChatStatus } from '@/types'

const STATUS_LABELS: Record<ChatStatus, string> = {
  new: 'New',
  processing: 'Processing',
  resolved: 'Resolved',
  closed: 'Closed',
  escalated: 'Escalated',
}

const STATUS_COLORS: Record<ChatStatus, string> = {
  new: '#00e5ff',
  processing: '#f5a623',
  resolved: '#00c48c',
  closed: '#6b7a90',
  escalated: '#ff4d6a',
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
  const { data: stats, isLoading, isError } = useStats()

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
          <p className="font-mono text-xs text-[#ff4d6a] mb-1">Failed to load analytics</p>
          <p className="font-mono text-[10px] text-[var(--kr-text-3)]">Backend not connected — check Integrations settings</p>
        </div>
      </div>
    )
  }

  const totalStatus = Object.values(stats.byStatus).reduce((a, b) => a + (b ?? 0), 0)
  const maxCategory = Math.max(...Object.values(stats.byCategory), 1)
  const resolvedCount = stats.byStatus.resolved ?? 0
  const resolvedRate = totalStatus > 0 ? Math.round((resolvedCount / totalStatus) * 100) : 0
  const escalatedCount = stats.byStatus.escalated ?? 0

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex items-center justify-between">
        <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] uppercase tracking-widest">Analytics</h1>
        <span className="font-mono text-[9px] text-[var(--kr-text-3)]">Live · updates every 60s</span>
      </div>

      {/* Key metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Chats" value={stats.total} sub="all time" />
        <StatCard label="Today" value={stats.today} sub="new chats" />
        <StatCard label="Resolved Rate" value={`${resolvedRate}%`} sub={`${resolvedCount} resolved`} />
        <StatCard label="Escalated" value={escalatedCount} sub="need attention" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Status breakdown */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5">
          <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-4">By Status</p>
          <div className="space-y-3">
            {(Object.keys(STATUS_LABELS) as ChatStatus[]).map((s) => (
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

        {/* Category breakdown */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5">
          <p className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-4">By Category</p>
          {Object.keys(stats.byCategory).length === 0 ? (
            <p className="font-mono text-[10px] text-[var(--kr-text-3)]">No category data yet</p>
          ) : (
            <div className="space-y-3">
              {Object.entries(stats.byCategory)
                .sort(([, a], [, b]) => b - a)
                .map(([cat, count]) => (
                  <BarRow
                    key={cat}
                    label={cat}
                    value={count}
                    max={maxCategory}
                    color="#00e5ff"
                  />
                ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
