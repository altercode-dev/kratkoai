'use client'

import { useStore } from '@/stores/ui'
import type { Chat } from '@/types'
import { formatTime, formatSLA, slaColor, priorityColor, tagColor, highlightText } from '@/lib/utils'

const STATUS_DOT: Record<string, string> = {
  new: 'bg-[#00e5ff]',
  processing: 'bg-[#00c48c]',
  resolved: 'bg-[var(--kr-text-3)]',
  closed: 'bg-[var(--kr-text-3)]',
  escalated: 'bg-[#ff4d6a]',
}

// Stable reference: a Zustand selector returning a fresh [] each call triggers an
// infinite render loop (React #185), since results are compared by identity.
const EMPTY_TAGS: string[] = []

interface Props {
  chat: Chat
  selected: boolean
  compact?: boolean
  onSelect: () => void
  isChecked?: boolean
  onToggleCheck?: (e: React.MouseEvent) => void
}

export function ChatItem({ chat, selected, compact = false, onSelect, isChecked = false, onToggleCheck }: Props) {
  const lastMsg = chat.messages.at(-1)
  const sla = formatSLA(chat.slaMinutes, chat.createdAt)
  const isOpen = chat.status !== 'resolved' && chat.status !== 'closed'
  const tags = useStore((s) => s.chatTags[chat.id] ?? EMPTY_TAGS)
  const isPinned = useStore((s) => s.pinnedChats.includes(chat.id))
  const togglePin = useStore((s) => s.togglePin)
  const searchQuery = useStore((s) => s.searchQuery)

  function Hl({ text }: { text: string }) {
    const parts = highlightText(text, searchQuery)
    return (
      <>
        {parts.map((p, i) =>
          p.hi
            ? <mark key={i} className="bg-[#f5c542]/30 text-[var(--kr-text)] not-italic rounded-sm">{p.text}</mark>
            : <span key={i}>{p.text}</span>
        )}
      </>
    )
  }

  return (
    <div
      data-chat-id={chat.id}
      role="listitem"
      aria-selected={selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
      className={`group flex flex-col gap-1 px-4 cursor-pointer border-b border-[var(--kr-border)] transition-colors outline-none
        ${compact ? 'py-2' : 'py-3'}
        ${selected ? 'bg-[#00e5ff]/5 border-l-2 border-l-[#00e5ff]' : isChecked ? 'bg-[#7b5ea7]/8' : 'hover:bg-[var(--kr-surface-2)]'}
        focus-visible:ring-1 focus-visible:ring-[#00e5ff]`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          {/* Bulk select checkbox */}
          {onToggleCheck && (
            <button
              onClick={onToggleCheck}
              aria-label={isChecked ? 'Deselect chat' : 'Select chat'}
              className={`w-4 h-4 shrink-0 rounded border flex items-center justify-center transition-all ${
                isChecked
                  ? 'bg-[#7b5ea7] border-[#7b5ea7] text-white'
                  : 'border-[var(--kr-border-2)] text-transparent group-hover:border-[var(--kr-text-3)]'
              }`}
            >
              {isChecked && (
                <svg width="8" height="8" viewBox="0 0 8 8" fill="none">
                  <path d="M1 4l2 2 4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>
              )}
            </button>
          )}
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[chat.status] ?? 'bg-[var(--kr-text-3)]'}`}
            aria-label={`Status: ${chat.status}`}
          />
          <span className="font-mono text-xs font-semibold text-[var(--kr-text)] truncate">
            <Hl text={chat.senderName} />
          </span>
          {isPinned && (
            <span className="font-mono text-[9px] text-[#f5c542] shrink-0">★</span>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Pin button — visible on hover or when pinned */}
          <button
            onClick={(e) => { e.stopPropagation(); togglePin(chat.id) }}
            aria-label={isPinned ? 'Unpin chat' : 'Pin chat'}
            className={`w-3.5 h-3.5 flex items-center justify-center text-[11px] leading-none transition-colors ${
              isPinned
                ? 'text-[#f5c542]'
                : 'text-transparent group-hover:text-[var(--kr-text-3)] hover:!text-[#f5c542]'
            }`}
          >
            ★
          </button>
          <span className={`font-mono text-[9px] ${isOpen ? slaColor(chat.slaMinutes, chat.createdAt) : 'text-[var(--kr-text-3)]'}`}>
            {sla}
          </span>
          <span className={`font-mono text-[9px] font-bold ${priorityColor(chat.priority)}`}>
            {chat.priority}
          </span>
        </div>
      </div>

      {!compact && lastMsg && (
        <p className="font-mono text-[11px] text-[var(--kr-text-2)] truncate pl-4">
          <Hl text={lastMsg.text} />
        </p>
      )}

      {!compact && (
        <div className="flex items-center justify-between pl-4">
          <span className="font-mono text-[10px] text-[var(--kr-text-3)] uppercase tracking-wide">
            {chat.category}
          </span>
          <span className="font-mono text-[9px] text-[var(--kr-text-3)]">
            {formatTime(chat.updatedAt)}
          </span>
        </div>
      )}

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1 pl-4 pt-0.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className={`font-mono text-[9px] px-1.5 py-0.5 rounded border ${tagColor(tag)}`}
            >
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
