'use client'

import { useStats } from '@/hooks/use-stats'

export function StatsSidebar() {
  const { data: stats, isLoading } = useStats()

  return (
    <div className="p-5 space-y-6">
      <h2 className="font-mono text-[10px] uppercase tracking-widest text-[#6b7a90]">
        Live Stats
      </h2>

      {isLoading && (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-12 bg-[#181c24] rounded-md animate-pulse" />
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
            <h3 className="font-mono text-[9px] uppercase tracking-widest text-[#6b7a90] mb-3">
              By Status
            </h3>
            <div className="space-y-1.5">
              {Object.entries(stats.byStatus).map(([status, count]) => (
                <div key={status} className="flex justify-between items-center">
                  <span className="font-mono text-[11px] text-[#8892a4] capitalize">{status}</span>
                  <span className="font-mono text-xs font-bold text-[#e8eaf2]">{count}</span>
                </div>
              ))}
            </div>
          </section>

          <section>
            <h3 className="font-mono text-[9px] uppercase tracking-widest text-[#6b7a90] mb-3">
              By Category
            </h3>
            <div className="space-y-1.5">
              {Object.entries(stats.byCategory).map(([cat, count]) => (
                <div key={cat} className="flex justify-between items-center">
                  <span className="font-mono text-[11px] text-[#8892a4] truncate max-w-[160px]">{cat}</span>
                  <span className="font-mono text-xs font-bold text-[#e8eaf2]">{count}</span>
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
    <div className="bg-[#181c24] rounded-md p-3 border border-[#1f2533]">
      <div className={`font-mono text-2xl font-bold ${accent ? 'text-[#00e5ff]' : 'text-[#e8eaf2]'}`}>
        {value}
      </div>
      <div className="font-mono text-[9px] uppercase tracking-widest text-[#6b7a90] mt-0.5">
        {label}
      </div>
    </div>
  )
}
