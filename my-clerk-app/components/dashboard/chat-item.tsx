'use client'

import type { Chat } from '@/types'
import { formatTime, formatSLA, priorityColor } from '@/lib/utils'

const STATUS_DOT: Record<string, string> = {
  new: 'bg-[#00e5ff]',
  processing: 'bg-[#00c48c]',
  resolved: 'bg-[#6b7a90]',
  closed: 'bg-[#6b7a90]',
  escalated: 'bg-[#ff4d6a]',
}

interface Props {
  chat: Chat
  selected: boolean
  compact?: boolean
  onSelect: () => void
}

export function ChatItem({ chat, selected, compact = false, onSelect }: Props) {
  const lastMsg = chat.messages.at(-1)
  const sla = formatSLA(chat.slaMinutes, chat.createdAt)
  const slaOverdue = sla === 'Overdue'

  return (
    <div
      role="listitem"
      aria-selected={selected}
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect()}
      className={`flex flex-col gap-1 px-4 cursor-pointer border-b border-[#1f2533] transition-colors outline-none
        ${compact ? 'py-2' : 'py-3'}
        ${selected ? 'bg-[#00e5ff]/5 border-l-2 border-l-[#00e5ff]' : 'hover:bg-[#181c24]'}
        focus-visible:ring-1 focus-visible:ring-[#00e5ff]`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[chat.status] ?? 'bg-[#6b7a90]'}`}
            aria-label={`Status: ${chat.status}`}
          />
          <span className="font-mono text-xs font-semibold text-[#e8eaf2] truncate">
            {chat.senderName}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className={`font-mono text-[9px] ${slaOverdue ? 'text-[#ff4d6a]' : 'text-[#6b7a90]'}`}>
            {sla}
          </span>
          <span className={`font-mono text-[9px] font-bold ${priorityColor(chat.priority)}`}>
            {chat.priority}
          </span>
        </div>
      </div>

      {!compact && lastMsg && (
        <p className="font-mono text-[11px] text-[#8892a4] truncate pl-4">
          {lastMsg.text}
        </p>
      )}

      {!compact && (
        <div className="flex items-center justify-between pl-4">
          <span className="font-mono text-[10px] text-[#6b7a90] uppercase tracking-wide">
            {chat.category}
          </span>
          <span className="font-mono text-[9px] text-[#6b7a90]">
            {formatTime(chat.updatedAt)}
          </span>
        </div>
      )}
    </div>
  )
}
