'use client'

import { useState } from 'react'

export default function SettingsPage() {
  const [workspace, setWorkspace] = useState('KratkoAI · Main Workspace')
  const [timezone, setTimezone] = useState('Europe/Moscow (UTC+3)')
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [compactCards, setCompactCards] = useState(false)
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[#e8eaf2] mb-6 uppercase tracking-widest">General</h1>
      <div className="max-w-xl space-y-5">
        <div className="bg-[#111318] border border-[#1f2533] rounded-xl p-5 space-y-4">
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wide text-[#6b7a90] block mb-2">
              Workspace Name
            </label>
            <input
              type="text"
              value={workspace}
              onChange={(e) => setWorkspace(e.target.value)}
              className="w-full bg-[#0a0c10] border border-[#1f2533] rounded-lg px-4 py-2.5 font-mono text-xs text-[#e8eaf2] focus:outline-none focus:border-[#00e5ff]/40"
            />
          </div>
          <div>
            <label className="font-mono text-[10px] uppercase tracking-wide text-[#6b7a90] block mb-2">
              Timezone
            </label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full bg-[#0a0c10] border border-[#1f2533] rounded-lg px-4 py-2.5 font-mono text-xs text-[#e8eaf2] focus:outline-none focus:border-[#00e5ff]/40"
            />
          </div>
        </div>

        <div className="bg-[#111318] border border-[#1f2533] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[#6b7a90]">Display</p>
          <Toggle label="Auto-refresh queue" value={autoRefresh} onChange={setAutoRefresh} />
          <Toggle label="Compact ticket cards" value={compactCards} onChange={setCompactCards} />
        </div>

        <button
          onClick={handleSave}
          className="font-mono text-[10px] uppercase tracking-wider px-5 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 transition-colors"
        >
          {saved ? 'Saved ✓' : 'Save Settings'}
        </button>
      </div>
    </div>
  )
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between">
      <span className="font-mono text-xs text-[#8892a4]">{label}</span>
      <button
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`w-10 h-5 rounded-full transition-colors relative ${value ? 'bg-[#00e5ff]' : 'bg-[#2a3347]'}`}
      >
        <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${value ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}
