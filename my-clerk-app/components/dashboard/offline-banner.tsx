'use client'

import { useBackendOnline } from '@/hooks/use-backend-online'

export function OfflineBanner() {
  const online = useBackendOnline()
  if (online) return null

  return (
    <div
      role="alert"
      className="shrink-0 bg-[#ff4d6a]/10 border-b border-[#ff4d6a]/30 px-6 py-2 flex items-center justify-center gap-2"
    >
      <span className="w-1.5 h-1.5 rounded-full bg-[#ff4d6a] shrink-0" />
      <span className="font-mono text-[11px] text-[#ff4d6a]">
        Backend offline — chat data may be stale. Check Integrations settings.
      </span>
    </div>
  )
}
