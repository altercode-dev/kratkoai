'use client'

import { useState } from 'react'

export default function IntegrationsPage() {
  const [token, setToken] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault()
    if (!token.trim()) return
    setSaving(true)
    await new Promise((r) => setTimeout(r, 800))
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[#e8eaf2] mb-6 uppercase tracking-widest">Integrations</h1>
      <div className="max-w-xl">
        <div className="bg-[#111318] border border-[#1f2533] rounded-xl p-5">
          <h2 className="font-mono text-xs font-bold text-[#e8eaf2] mb-1">Telegram Bot</h2>
          <p className="font-mono text-[11px] text-[#6b7a90] mb-4">
            Connect your Telegram bot token to enable AI support.
          </p>
          <form onSubmit={handleConnect} className="space-y-3">
            <input
              type="text"
              placeholder="Bot token (e.g. 123456:ABC-DEF...)"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              className="w-full bg-[#0a0c10] border border-[#1f2533] rounded-lg px-4 py-2.5 font-mono text-xs text-[#e8eaf2] placeholder-[#6b7a90] focus:outline-none focus:border-[#00e5ff]/40"
            />
            <button
              type="submit"
              disabled={saving || !token.trim()}
              className="font-mono text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {saving ? 'Connecting…' : saved ? 'Connected ✓' : 'Connect Bot'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
