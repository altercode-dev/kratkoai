'use client'

import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth/hooks'
import { createApi } from '@/lib/api'
import { useToastStore } from '@/stores/toast'
import type { Chat } from '@/types'

interface Props {
  chat: Chat
  onUseDraft: (text: string) => void
  onClose: () => void
}

export function AIPanel({ chat, onUseDraft, onClose }: Props) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  const push = useToastStore((s) => s.push)

  const lastAi = chat.messages.findLast((m) => m.aiSuggestion)
  const suggestion = lastAi?.aiSuggestion ?? null
  const confidence = lastAi?.aiConfidence ?? 0

  async function handleRegenerate() {
    setLoading(true)
    setError(null)
    try {
      const api = createApi(() => getToken())
      await api.regenerate(chat.id)
      await queryClient.invalidateQueries({ queryKey: ['chats'] })
      push('AI suggestion updated', 'success')
    } catch {
      setError('Failed to regenerate. Try again.')
      push('Failed to regenerate', 'error')
    } finally {
      setLoading(false)
    }
  }

  const confidenceColor =
    confidence >= 80 ? '#00c48c' : confidence >= 50 ? '#f5a623' : '#ff4d6a'

  return (
    <div className="absolute inset-y-0 right-0 w-72 flex flex-col bg-[var(--kr-surface)] border-l border-[var(--kr-border)] z-10 shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--kr-border)] shrink-0">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#7b5ea7]">
          AI Suggestion
        </span>
        <button
          onClick={onClose}
          className="font-mono text-[10px] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] transition-colors"
          aria-label="Close AI panel"
        >
          ✕
        </button>
      </div>

      {/* Confidence bar */}
      <div className="px-4 pt-4 pb-3 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)]">
            Confidence
          </span>
          <span className="font-mono text-xs font-bold" style={{ color: confidenceColor }}>
            {confidence}%
          </span>
        </div>
        <div className="h-1 bg-[var(--kr-border)] rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${confidence}%`, backgroundColor: confidenceColor }}
          />
        </div>
      </div>

      {/* Suggestion text */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {suggestion ? (
          <div className="p-3 bg-[#7b5ea7]/10 border border-[#7b5ea7]/20 rounded-lg">
            <p className="font-mono text-xs text-[var(--kr-text)] leading-relaxed whitespace-pre-wrap">
              {suggestion}
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-center h-24">
            <p className="font-mono text-[10px] text-[var(--kr-text-3)]">No AI suggestion available</p>
          </div>
        )}

        {error && (
          <p className="mt-2 font-mono text-[9px] text-[#ff4d6a]">{error}</p>
        )}
      </div>

      {/* Actions */}
      <div className="shrink-0 px-4 pb-4 space-y-2">
        <button
          onClick={() => suggestion && onUseDraft(suggestion)}
          disabled={!suggestion}
          className="w-full font-mono text-[10px] py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          Use draft ↗
        </button>
        <button
          onClick={handleRegenerate}
          disabled={loading}
          className="w-full font-mono text-[10px] py-2 rounded-lg bg-[#7b5ea7]/10 text-[#7b5ea7] border border-[#7b5ea7]/30 hover:bg-[#7b5ea7]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? 'Generating…' : 'Regenerate ↺'}
        </button>
      </div>
    </div>
  )
}
