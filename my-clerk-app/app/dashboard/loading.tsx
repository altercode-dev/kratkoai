export default function DashboardLoading() {
  return (
    <div className="flex h-full">
      <div className="w-80 border-r border-[#1f2533] p-4 space-y-3">
        <div className="h-8 bg-[#1f2533] rounded-lg animate-pulse" />
        <div className="h-6 bg-[#1f2533] rounded animate-pulse w-3/4" />
        {[...Array(6)].map((_, i) => (
          <div key={i} className="h-16 bg-[#1f2533] rounded-lg animate-pulse" />
        ))}
      </div>
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-6 h-6 border-2 border-[#00e5ff] border-t-transparent rounded-full animate-spin" />
          <span className="font-mono text-[10px] text-[#6b7a90]">Loading…</span>
        </div>
      </div>
    </div>
  )
}
