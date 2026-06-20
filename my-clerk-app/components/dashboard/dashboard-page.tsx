'use client'

import { useState } from 'react'
import { QueryProvider } from './query-provider'
import { ChatList } from './chat-list'
import { ConversationView } from './conversation-view'
import { StatsSidebar } from './stats-sidebar'
import { useStore } from '@/stores/ui'
import type { Chat } from '@/types'

export function DashboardPage() {
  const { selectedChatId, setSelectedChat, statsSidebarOpen } = useStore()
  const [selectedChat, setChat] = useState<Chat | null>(null)

  function handleSelectChat(chat: Chat) {
    setChat(chat)
    setSelectedChat(chat.id)
  }

  return (
    <QueryProvider>
      <div className="flex h-full overflow-hidden">
        {/* Left: chat list */}
        <div
          className={`w-[300px] shrink-0 border-r border-[#1f2533] bg-[#111318] flex flex-col overflow-hidden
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
          <div className="w-[320px] shrink-0 border-l border-[#1f2533] bg-[#111318] overflow-y-auto hidden lg:block">
            <StatsSidebar />
          </div>
        )}
      </div>
    </QueryProvider>
  )
}
