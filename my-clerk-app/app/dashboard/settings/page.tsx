'use client'

import { useStore } from '@/stores/ui'

export default function SettingsPage() {
  const { autoRefresh, setAutoRefresh, compactCards, setCompactCards } = useStore()

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">General</h1>
      <div className="max-w-xl space-y-5">
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">Display</p>
          <Toggle
            label="Auto-refresh queue"
            description="Poll for new chats every 5 seconds"
            value={autoRefresh}
            onChange={setAutoRefresh}
          />
          <Toggle
            label="Compact ticket cards"
            description="Hide message preview in chat list"
            value={compactCards}
            onChange={setCompactCards}
          />
        </div>

        <p className="font-mono text-[10px] text-[var(--kr-text-3)]">
          Settings are saved automatically and persist across sessions.
        </p>
      </div>
    </div>
  )
}

function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string
  description: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span className="font-mono text-xs text-[var(--kr-text)] block">{label}</span>
        <span className="font-mono text-[10px] text-[var(--kr-text-3)]">{description}</span>
      </div>
      <button
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${value ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
      >
        <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${value ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}
