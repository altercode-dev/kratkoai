'use client'

import { useStore } from '@/stores/ui'
import { useChats } from '@/hooks/use-chats'
import { useStreamPoll } from '@/hooks/use-stream-poll'
import { ChatItem } from './chat-item'
import { tagColor } from '@/lib/utils'
import type { Chat, ChatStatus } from '@/types'

const STATUS_TABS: Array<{ label: string; value: 'all' | ChatStatus }> = [
  { label: 'All', value: 'all' },
  { label: 'New', value: 'new' },
  { label: 'Active', value: 'processing' },
  { label: 'Done', value: 'resolved' },
]

interface Props {
  selectedId: string | null
  onSelect: (chat: Chat) => void
}

export function ChatList({ selectedId, onSelect }: Props) {
  const { filter, setFilter, searchQuery, setSearchQuery, compactCards, availableTags, chatTags, tagFilter, setTagFilter } = useStore()
  const { data: chats, isLoading, error } = useChats(filter)
  useStreamPoll()

  const usedTags = availableTags.filter((tag) =>
    Object.values(chatTags).some((tags) => tags.includes(tag))
  )

  const filtered = chats?.filter((c) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase()
      const matchesSearch =
        c.senderName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.messages.at(-1)?.text.toLowerCase().includes(q)
      if (!matchesSearch) return false
    }
    if (tagFilter) {
      const tags = chatTags[c.id] ?? []
      if (!tags.includes(tagFilter)) return false
    }
    return true
  })

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-[var(--kr-border)] space-y-2">
        <input
          type="text"
          placeholder="Search chats..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-md px-3 py-1.5 text-xs font-mono text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40"
        />
        {usedTags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {usedTags.map((tag) => (
              <button
                key={tag}
                onClick={() => setTagFilter(tagFilter === tag ? null : tag)}
                className={`font-mono text-[9px] px-1.5 py-0.5 rounded border transition-colors ${
                  tagFilter === tag
                    ? tagColor(tag)
                    : 'text-[var(--kr-text-3)] border-[var(--kr-border)] hover:border-[var(--kr-border-2)]'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex border-b border-[var(--kr-border)]" role="tablist" aria-label="Chat filter">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            aria-selected={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={`flex-1 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors ${
              filter === tab.value
                ? 'text-[#00e5ff] border-b-2 border-[#00e5ff]'
                : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto" role="list" aria-label="Chat queue">
        {isLoading && (
          <div className="p-4 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-16 bg-[var(--kr-surface-2)] rounded-md animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-4 text-[#ff4d6a] font-mono text-xs">
            Failed to load chats
          </div>
        )}

        {filtered?.length === 0 && !isLoading && (
          <div className="p-4 text-[var(--kr-text-3)] font-mono text-xs text-center mt-8">
            No chats found
          </div>
        )}

        {filtered?.map((chat) => (
          <ChatItem
            key={chat.id}
            chat={chat}
            selected={chat.id === selectedId}
            compact={compactCards}
            onSelect={() => onSelect(chat)}
          />
        ))}
      </div>
    </div>
  )
}
