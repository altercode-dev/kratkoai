'use client'

import { useStore } from '@/stores/ui'
import { useChats } from '@/hooks/use-chats'
import { useStreamPoll } from '@/hooks/use-stream-poll'
import { ChatItem } from './chat-item'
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
  const { filter, setFilter, searchQuery, setSearchQuery, compactCards } = useStore()
  const { data: chats, isLoading, error } = useChats(filter)
  useStreamPoll()

  const filtered = chats?.filter((c) => {
    if (!searchQuery) return true
    const q = searchQuery.toLowerCase()
    return (
      c.senderName.toLowerCase().includes(q) ||
      c.category.toLowerCase().includes(q) ||
      c.messages.at(-1)?.text.toLowerCase().includes(q)
    )
  })

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-[#1f2533]">
        <input
          type="text"
          placeholder="Search chats..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full bg-[#0a0c10] border border-[#1f2533] rounded-md px-3 py-1.5 text-xs font-mono text-[#e8eaf2] placeholder-[#6b7a90] focus:outline-none focus:border-[#00e5ff]/40"
        />
      </div>

      <div className="flex border-b border-[#1f2533]" role="tablist" aria-label="Chat filter">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            role="tab"
            aria-selected={filter === tab.value}
            onClick={() => setFilter(tab.value)}
            className={`flex-1 py-2 font-mono text-[10px] uppercase tracking-wider transition-colors ${
              filter === tab.value
                ? 'text-[#00e5ff] border-b-2 border-[#00e5ff]'
                : 'text-[#6b7a90] hover:text-[#e8eaf2]'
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
              <div key={i} className="h-16 bg-[#181c24] rounded-md animate-pulse" />
            ))}
          </div>
        )}

        {error && (
          <div className="p-4 text-[#ff4d6a] font-mono text-xs">
            Failed to load chats
          </div>
        )}

        {filtered?.length === 0 && !isLoading && (
          <div className="p-4 text-[#6b7a90] font-mono text-xs text-center mt-8">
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
