'use client'

import { useState } from 'react'
import { ChatList } from './chat-list'
import { KanbanBoard } from './kanban-board'
import { ConversationView } from './conversation-view'
import { StatsSidebar } from './stats-sidebar'
import { useStore } from '@/stores/ui'
import type { Chat } from '@/types'

export function DashboardPage() {
  const { selectedChatId, setSelectedChat, statsSidebarOpen, viewMode } = useStore()
  const [selectedChat, setChat] = useState<Chat | null>(null)

  function handleSelectChat(chat: Chat) {
    setChat(chat)
    setSelectedChat(chat.id)
  }

  if (viewMode === 'kanban') {
    return (
      <div className="flex h-full overflow-hidden">
        {/* Kanban board — full width, shrinks when conversation opens */}
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <KanbanBoard onSelect={handleSelectChat} />
        </div>

        {/* Conversation view — slides in from the right when a card is selected */}
        {selectedChatId && (
          <div className="w-[460px] shrink-0 border-l border-[var(--kr-border)] flex flex-col overflow-hidden">
            <ConversationView chat={selectedChat} onBack={() => setSelectedChat(null)} />
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Left: chat list */}
      <div
        className={`w-[300px] shrink-0 border-r border-[var(--kr-border)] bg-[var(--kr-surface)] flex flex-col overflow-hidden
          ${selectedChatId ? 'hidden md:flex' : 'flex'}`}
      >
        <ChatList selectedId={selectedChatId} onSelect={handleSelectChat} />
      </div>

      {/* Center: conversation */}
      <div
        className={`flex-1 flex flex-col overflow-hidden
          ${!selectedChatId ? 'hidden md:flex' : 'flex'}`}
      >
        <ConversationView chat={selectedChat} onBack={() => setSelectedChat(null)} />
      </div>

      {/* Right: stats sidebar */}
      {statsSidebarOpen && (
        <div className="w-[320px] shrink-0 border-l border-[var(--kr-border)] bg-[var(--kr-surface)] overflow-y-auto hidden lg:block">
          <StatsSidebar />
        </div>
      )}
    </div>
  )
}
