import type { Stats } from "@/lib/types";

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-lg border border-zinc-200 bg-white p-4">
      <p className="text-xs text-zinc-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-zinc-900">{value}</p>
    </div>
  );
}

export function StatsPanel({ stats }: { stats: Stats }) {
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Сегодня" value={stats.today} />
        <StatCard label="За неделю" value={stats.week} />
        <StatCard label="За месяц" value={stats.month} />
        <StatCard label="Всего" value={stats.total} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="mb-2 text-xs font-medium text-zinc-500">По статусу</p>
          <div className="flex flex-col gap-1">
            {Object.entries(stats.byStatus).map(([status, count]) => (
              <div key={status} className="flex justify-between text-sm">
                <span className="text-zinc-600 capitalize">{status}</span>
                <span className="font-medium">{count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="mb-2 text-xs font-medium text-zinc-500">По приоритету</p>
          <div className="flex flex-col gap-1">
            {Object.entries(stats.byPriority).map(([priority, count]) => (
              <div key={priority} className="flex justify-between text-sm">
                <span className="font-bold text-zinc-700">{priority}</span>
                <span>{count}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-zinc-400">
            Среднее время ответа: <span className="font-medium">{stats.avgResponseTimeLabel}</span>
          </p>
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <p className="mb-2 text-xs font-medium text-zinc-500">SLA под риском</p>
          {stats.slaRisk.length === 0 ? (
            <p className="text-sm text-zinc-400">Всё в порядке</p>
          ) : (
            <div className="flex flex-col gap-1">
              {stats.slaRisk.map((r) => (
                <div key={r.id} className="flex justify-between text-sm">
                  <span className="font-medium text-red-600">{r.priority}</span>
                  <span className="text-zinc-500">
                    {r.minutesLeft < 0 ? `${Math.abs(r.minutesLeft)}м просрочено` : `${r.minutesLeft}м осталось`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
