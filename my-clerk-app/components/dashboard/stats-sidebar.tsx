'use client'

import { useStats } from '@/hooks/use-stats'

export function StatsSidebar() {
  const { data: stats, isLoading } = useStats()

  return (
    <div className="p-5 space-y-6">
      <h2 className="font-mono text-[10px] uppercase tracking-widest text-[var(--kr-text-3)]">
        Live Stats
      </h2>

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
            <StatCard label="Total" value={stats.total} />
            <StatCard label="Today" value={stats.today} accent />
          </div>

          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] mb-3">
              By Status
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
              By Category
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
