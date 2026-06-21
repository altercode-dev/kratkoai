'use client'

import { useRef, useState, useEffect } from 'react'
import { useSendReply, useUpdateStatus } from '@/hooks/use-chats'
import { AIPanel } from './ai-panel'
import type { Chat } from '@/types'
import { formatTime, priorityColor } from '@/lib/utils'

interface Props {
  chat: Chat | null
  onBack: () => void
}

export function ConversationView({ chat, onBack }: Props) {
  const [draft, setDraft] = useState('')
  const [aiOpen, setAiOpen] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const sendReply = useSendReply()
  const updateStatus = useUpdateStatus()

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
    setDraft('')
    setAiOpen(false)
  }, [chat?.id])

  if (!chat) {
    return (
      <div className="flex-1 flex items-center justify-center h-full">
        <p className="font-mono text-xs text-[#6b7a90]">Select a chat to view conversation</p>
      </div>
    )
  }

  async function handleSend() {
    const text = draft.trim()
    if (!text || !chat) return
    setDraft('')
    await sendReply.mutateAsync({ chatId: chat.chatId, text })
  }

  const hasAiSuggestion = chat.messages.some((m) => m.aiSuggestion)

  return (
    <div className="flex flex-col h-full relative" aria-label="Conversation">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-[#1f2533] bg-[#111318] shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            className="md:hidden font-mono text-xs text-[#6b7a90] hover:text-[#e8eaf2] mr-1"
            aria-label="Back to chat list"
          >
            ← Back
          </button>
          <div>
            <span className="font-mono text-sm font-bold text-[#e8eaf2]">{chat.senderName}</span>
            <span className={`ml-3 font-mono text-[10px] font-bold ${priorityColor(chat.priority)}`}>
              {chat.priority}
            </span>
            <span className="ml-2 font-mono text-[10px] text-[#6b7a90] uppercase">{chat.category}</span>
          </div>
        </div>

        <div className="flex gap-2">
          {/* AI toggle */}
          <button
            onClick={() => setAiOpen((v) => !v)}
            aria-label="Toggle AI panel"
            className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
              aiOpen
                ? 'bg-[#7b5ea7]/20 text-[#7b5ea7] border-[#7b5ea7]/50'
                : hasAiSuggestion
                  ? 'bg-[#7b5ea7]/10 text-[#7b5ea7] border-[#7b5ea7]/30 hover:bg-[#7b5ea7]/20'
                  : 'bg-transparent text-[#6b7a90] border-[#1f2533] hover:border-[#7b5ea7]/30 hover:text-[#7b5ea7]'
            }`}
          >
            ✦ AI{hasAiSuggestion ? ' ·' : ''}
          </button>

          {chat.status !== 'resolved' && (
            <button
              onClick={() => updateStatus.mutate({ chatId: chat.id, status: 'resolved' })}
              className="font-mono text-[10px] px-3 py-1.5 rounded-md bg-[#00c48c]/10 text-[#00c48c] border border-[#00c48c]/30 hover:bg-[#00c48c]/20 transition-colors"
            >
              Resolve
            </button>
          )}
          {chat.status !== 'escalated' && (
            <button
              onClick={() => updateStatus.mutate({ chatId: chat.id, status: 'escalated' })}
              className="font-mono text-[10px] px-3 py-1.5 rounded-md bg-[#ff4d6a]/10 text-[#ff4d6a] border border-[#ff4d6a]/30 hover:bg-[#ff4d6a]/20 transition-colors"
            >
              Escalate
            </button>
          )}
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3" aria-live="polite" aria-label="Messages">
        {chat.messages.map((msg, i) => {
          const isUser = msg.role === 'user'
          return (
            <div key={i} className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}>
              <div
                className={`max-w-[75%] px-3.5 py-2.5 rounded-xl font-mono text-xs leading-relaxed ${
                  isUser
                    ? 'bg-[#181c24] text-[#e8eaf2] rounded-tl-none'
                    : 'bg-[#00e5ff]/10 text-[#e8eaf2] rounded-tr-none border border-[#00e5ff]/20'
                }`}
              >
                {msg.text}
              </div>
              <span className="font-mono text-[9px] text-[#6b7a90] mt-1 px-1">
                {formatTime(msg.timestamp)}
              </span>
            </div>
          )
        })}
        <div ref={bottomRef} />
      </div>

      {/* Reply box */}
      <div className="shrink-0 p-4 border-t border-[#1f2533] bg-[#111318]">
        <div className="flex gap-2 items-end">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                handleSend()
              }
            }}
            placeholder="Type reply… (Enter to send, Shift+Enter for new line)"
            rows={2}
            aria-label="Reply input"
            className="flex-1 bg-[#0a0c10] border border-[#1f2533] rounded-xl px-4 py-3 font-mono text-xs text-[#e8eaf2] placeholder-[#6b7a90] resize-none focus:outline-none focus:border-[#00e5ff]/40 leading-relaxed"
          />
          <button
            onClick={handleSend}
            disabled={!draft.trim() || sendReply.isPending}
            aria-label="Send reply"
            className="shrink-0 w-9 h-9 flex items-center justify-center rounded-xl bg-[#00e5ff] text-[#0a0c10] disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#00e5ff]/90 transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 2L11 13" /><path d="M22 2L15 22 11 13 2 9l20-7z" />
            </svg>
          </button>
        </div>
      </div>

      {/* AI Panel drawer */}
      {aiOpen && (
        <AIPanel
          chat={chat}
          onUseDraft={(text) => { setDraft(text); setAiOpen(false) }}
          onClose={() => setAiOpen(false)}
        />
      )}
    </div>
  )
}
