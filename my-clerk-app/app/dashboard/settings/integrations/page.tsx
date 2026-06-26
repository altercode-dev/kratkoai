'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import { createApi, ApiError } from '@/lib/api'
import { useToastStore } from '@/stores/toast'

function connectErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    // 1 bot = 1 account: the most common confusing case.
    if (err.status === 409) return 'This bot is already linked to another account. Disconnect it there first, then try again.'
    if (err.status === 400 && /token/i.test(err.message)) return 'Invalid bot token. Re-copy it from @BotFather and try again.'
    if (err.status === 502) return "Couldn't set the Telegram webhook — the backend may be unreachable. Tell altercode-dev."
    // Fall back to the backend's own message if it sent one.
    if (err.message && !err.message.startsWith('API ')) return err.message
  }
  return 'Failed to connect — check your token and try again.'
}

export default function IntegrationsPage() {
  const { getToken } = useAuth()
  const qc = useQueryClient()
  const api = createApi(getToken)
  const [token, setToken] = useState('')
  const push = useToastStore((s) => s.push)

  const { data: botStatus, isLoading } = useQuery({
    queryKey: ['bot-status'],
    queryFn: () => api.getBotStatus(),
    retry: false,
  })

  const connect = useMutation({
    mutationFn: (t: string) => api.connectBot(t),
    onSuccess: () => {
      setToken('')
      qc.invalidateQueries({ queryKey: ['bot-status'] })
      push('Bot connected', 'success')
    },
    onError: (err) => push(connectErrorMessage(err), 'error'),
  })

  const disconnect = useMutation({
    mutationFn: () => api.disconnectBot(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bot-status'] })
      push('Bot disconnected', 'info')
    },
    onError: () => push('Failed to disconnect', 'error'),
  })

  const connected = botStatus?.connected ?? false

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">Integrations</h1>
      <div className="max-w-xl space-y-4">

        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-mono text-xs font-bold text-[var(--kr-text)]">Telegram Bot</h2>
              <p className="font-mono text-[11px] text-[var(--kr-text-3)] mt-0.5">
                Connect your Telegram bot to receive and reply to support chats.
              </p>
            </div>
            {isLoading ? (
              <span className="font-mono text-[10px] text-[var(--kr-text-3)] shrink-0">Checking…</span>
            ) : (
              <span className={`font-mono text-[10px] font-bold shrink-0 px-2 py-1 rounded-md ${
                connected
                  ? 'text-[#00c48c] bg-[#00c48c]/10 border border-[#00c48c]/30'
                  : 'text-[var(--kr-text-3)] bg-[var(--kr-border)]/50 border border-[var(--kr-border)]'
              }`}>
                {connected ? '● Connected' : '○ Disconnected'}
              </span>
            )}
          </div>

          {connected && botStatus ? (
            <div className="space-y-3">
              {botStatus.bot?.username && (
                <div className="bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-4 py-3">
                  <p className="font-mono text-[10px] text-[var(--kr-text-3)] mb-1">Bot username</p>
                  <p className="font-mono text-xs text-[var(--kr-text)]">@{botStatus.bot.username}</p>
                  {botStatus.bot.first_name && (
                    <p className="font-mono text-[9px] text-[var(--kr-text-3)] mt-1">
                      {botStatus.bot.first_name}
                    </p>
                  )}
                </div>
              )}
              <button
                onClick={() => disconnect.mutate()}
                disabled={disconnect.isPending}
                className="font-mono text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg bg-[#ff4d6a]/10 text-[#ff4d6a] border border-[#ff4d6a]/30 hover:bg-[#ff4d6a]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {disconnect.isPending ? 'Disconnecting…' : 'Disconnect Bot'}
              </button>
              {disconnect.isError && (
                <p className="font-mono text-[10px] text-[#ff4d6a]">Failed to disconnect — try again</p>
              )}
            </div>
          ) : (
            <form
              onSubmit={(e) => { e.preventDefault(); if (token.trim()) connect.mutate(token.trim()) }}
              className="space-y-3"
            >
              <input
                type="text"
                placeholder="Bot token (e.g. 123456:ABC-DEF…)"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-4 py-2.5 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40"
              />
              <button
                type="submit"
                disabled={connect.isPending || !token.trim()}
                className="font-mono text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {connect.isPending ? 'Connecting…' : 'Connect Bot'}
              </button>
              {connect.isError && (
                <p className="font-mono text-[10px] text-[#ff4d6a]">{connectErrorMessage(connect.error)}</p>
              )}
            </form>
          )}
        </div>

        {!connected && !isLoading && (
          <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-4">
            <p className="font-mono text-[10px] text-[var(--kr-text-3)] leading-relaxed">
              <span className="text-[var(--kr-text)]">How to get a token:</span> Open Telegram → search for{' '}
              <span className="text-[#00e5ff]">@BotFather</span> → send /newbot → follow the prompts → paste the token above.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
