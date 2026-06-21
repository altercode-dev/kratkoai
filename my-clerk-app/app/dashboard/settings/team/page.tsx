'use client'

import { useState } from 'react'
import { useUser } from '@clerk/nextjs'

export default function TeamPage() {
  const { user } = useUser()
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  function handleInvite(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim()) return
    setSent(true)
    setEmail('')
    setTimeout(() => setSent(false), 3000)
  }

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[#e8eaf2] mb-6 uppercase tracking-widest">Team</h1>
      <div className="max-w-xl space-y-5">

        {/* Current members */}
        <div className="bg-[#111318] border border-[#1f2533] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[#6b7a90]">Members</p>
          {user && (
            <div className="flex items-center gap-3">
              {user.imageUrl ? (
                <img
                  src={user.imageUrl}
                  alt={user.fullName ?? 'You'}
                  className="w-8 h-8 rounded-full"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#2a3347] flex items-center justify-center font-mono text-xs text-[#00e5ff]">
                  {(user.fullName ?? user.primaryEmailAddress?.emailAddress ?? '?')[0].toUpperCase()}
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-mono text-xs text-[#e8eaf2] truncate">
                  {user.fullName ?? user.primaryEmailAddress?.emailAddress ?? 'You'}
                </p>
                {user.primaryEmailAddress && (
                  <p className="font-mono text-[10px] text-[#6b7a90] truncate">
                    {user.primaryEmailAddress.emailAddress}
                  </p>
                )}
              </div>
              <span className="font-mono text-[9px] text-[#00e5ff] bg-[#00e5ff]/10 border border-[#00e5ff]/30 rounded px-2 py-0.5 shrink-0">
                Owner
              </span>
            </div>
          )}
        </div>

        {/* Invite */}
        <div className="bg-[#111318] border border-[#1f2533] rounded-xl p-5 space-y-3">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[#6b7a90]">Invite Teammate</p>
          <p className="font-mono text-[11px] text-[#6b7a90]">
            Team invites will be available once the backend is connected.
          </p>
          <form onSubmit={handleInvite} className="flex gap-2">
            <input
              type="email"
              placeholder="colleague@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 bg-[#0a0c10] border border-[#1f2533] rounded-lg px-4 py-2.5 font-mono text-xs text-[#e8eaf2] placeholder-[#6b7a90] focus:outline-none focus:border-[#00e5ff]/40"
            />
            <button
              type="submit"
              disabled={!email.trim()}
              className="font-mono text-[10px] uppercase tracking-wider px-4 py-2.5 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
            >
              {sent ? 'Sent ✓' : 'Invite'}
            </button>
          </form>
        </div>

      </div>
    </div>
  )
}
