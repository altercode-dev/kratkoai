'use client'

import { useTranslations } from 'next-intl'
import { useChats } from '@/hooks/use-chats'
import { useStore } from '@/stores/ui'
import type { Chat } from '@/types'
import { formatSLA, priorityColor, tagColor } from '@/lib/utils'

interface Props {
  onSelect: (chat: Chat) => void
}

export function KanbanBoard({ onSelect }: Props) {
  const t = useTranslations('kanban')
  const { data: chats, isLoading, error } = useChats('all')
  const { selectedChatId, chatTags, setViewMode } = useStore()

  const COLUMNS: Array<{ status: string; label: string; color: string }> = [
    { status: 'new',        label: t('new'),        color: '#00e5ff' },
    { status: 'processing', label: t('inProgress'), color: '#00c48c' },
    { status: 'escalated',  label: t('escalated'),  color: '#ff4d6a' },
    { status: 'resolved',   label: t('resolved'),   color: '#6b7a90' },
  ]

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Board header */}
      <div className="shrink-0 flex items-center justify-between px-4 py-2.5 border-b border-[var(--kr-border)] bg-[var(--kr-surface)]">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--kr-text-3)]">{t('title')}</span>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setViewMode('list')}
            title={t('listView')}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
              <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
            </svg>
          </button>
          <button
            title={t('kanbanView')}
            className="w-7 h-7 flex items-center justify-center rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] transition-colors"
            aria-current="true"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="3" y="3" width="7" height="18" rx="1" /><rect x="14" y="3" width="7" height="11" rx="1" />
            </svg>
          </button>
        </div>
      </div>

      {/* Columns */}
      {isLoading && (
        <div className="flex-1 overflow-x-auto overflow-y-hidden">
          <div className="flex gap-3 h-full p-4 min-w-max">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex flex-col w-64 shrink-0 gap-2">
                <div className="flex items-center justify-between mb-1 px-1">
                  <div className="h-3 w-20 bg-[var(--kr-surface-2)] rounded-full animate-pulse" />
                  <div className="h-4 w-6 bg-[var(--kr-surface-2)] rounded-full animate-pulse" />
                </div>
                <div className="h-0.5 bg-[var(--kr-border)] rounded-full mb-1" />
                {[...Array(i === 0 ? 3 : i === 1 ? 2 : 1)].map((_, j) => (
                  <div key={j} className="h-24 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl animate-pulse" />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex-1 flex items-center justify-center">
          <p className="font-mono text-xs text-[#ff4d6a]">Failed to load chats</p>
        </div>
      )}

      {!isLoading && !error && (
        <div className="flex-1 overflow-x-auto overflow-y-hidden">
          <div className="flex gap-3 h-full p-4 min-w-max">
            {COLUMNS.map(({ status, label, color }) => {
              const cards = (chats ?? []).filter((c) => c.status === status)
              return (
                <div key={status} className="flex flex-col w-64 shrink-0">
                  {/* Column header */}
                  <div className="flex items-center justify-between mb-3 px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: color }} />
                      <span className="font-mono text-[11px] font-semibold text-[var(--kr-text)]">{label}</span>
                    </div>
                    <span className="font-mono text-[9px] text-[var(--kr-text-3)] bg-[var(--kr-surface-2)] border border-[var(--kr-border)] px-1.5 py-0.5 rounded-full">
                      {cards.length}
                    </span>
                  </div>

                  {/* Column top accent */}
                  <div className="h-0.5 rounded-full mb-3 mx-1" style={{ background: color, opacity: 0.4 }} />

                  {/* Cards */}
                  <div className="flex-1 overflow-y-auto space-y-2 pr-1 pb-2">
                    {cards.length === 0 && (
                      <div className="h-14 border border-dashed border-[var(--kr-border)] rounded-xl flex items-center justify-center">
                        <p className="font-mono text-[9px] text-[var(--kr-text-3)]">{t('empty')}</p>
                      </div>
                    )}
                    {cards.map((chat) => (
                      <KanbanCard
                        key={chat.id}
                        chat={chat}
                        selected={chat.id === selectedChatId}
                        tags={chatTags[chat.id] ?? []}
                        accentColor={color}
                        onClick={() => onSelect(chat)}
                      />
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}

interface CardProps {
  chat: Chat
  selected: boolean
  tags: string[]
  accentColor: string
  onClick: () => void
}

function KanbanCard({ chat, selected, tags, accentColor, onClick }: CardProps) {
  const lastMsg = chat.messages.at(-1)
  const sla = formatSLA(chat.slaMinutes, chat.createdAt)
  const slaOverdue = sla === 'Overdue'

  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-xl border p-3 space-y-2 transition-all ${
        selected
          ? 'border-[#00e5ff]/50 bg-[#00e5ff]/5 ring-1 ring-[#00e5ff]/20'
          : 'border-[var(--kr-border)] bg-[var(--kr-surface)] hover:border-[var(--kr-border-2)] hover:bg-[var(--kr-surface-2)]'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold text-[var(--kr-text)] leading-tight line-clamp-1">
          {chat.senderName}
        </span>
        <span className={`font-mono text-[9px] font-bold shrink-0 ${priorityColor(chat.priority)}`}>
          {chat.priority}
        </span>
      </div>

      {lastMsg && (
        <p className="font-mono text-[10px] text-[var(--kr-text-2)] line-clamp-2 leading-relaxed">
          {lastMsg.text}
        </p>
      )}

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-wide text-[var(--kr-text-3)] truncate">
          {chat.category}
        </span>
        <span className={`font-mono text-[9px] shrink-0 ${slaOverdue ? 'text-[#ff4d6a]' : 'text-[var(--kr-text-3)]'}`}>
          {sla}
        </span>
      </div>

      {tags.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {tags.map((tag) => (
            <span key={tag} className={`font-mono text-[8px] px-1 py-0.5 rounded border ${tagColor(tag)}`}>
              {tag}
            </span>
          ))}
        </div>
      )}
    </button>
  )
}
