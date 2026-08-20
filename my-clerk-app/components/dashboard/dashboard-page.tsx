'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react'
import { ChatList } from './chat-list'
import { KanbanBoard } from './kanban-board'
import { ConversationView } from './conversation-view'
import { StatsSidebar } from './stats-sidebar'
import { useStore } from '@/stores/ui'
import { useChats } from '@/hooks/use-chats'
import type { Chat } from '@/types'

export function DashboardPage() {
  const {
    selectedChatId, setSelectedChat,
    statsSidebarOpen, toggleStatsSidebar, viewMode,
    focusMode,
    chatListWidth, setChatListWidth,
    filter,
  } = useStore()
  const { data: chats } = useChats(filter)
  const [clickedChat, setClickedChat] = useState<Chat | null>(null)

  // Always prefer the freshest version of the selected chat from the live query,
  // so new customer messages appear in the open conversation in real time. Fall
  // back to the clicked snapshot if the chat is filtered out of the current view.
  const selectedChat =
    (selectedChatId ? chats?.find((c) => c.id === selectedChatId) : null) ?? clickedChat

  function handleSelectChat(chat: Chat) {
    setClickedChat(chat)
    setSelectedChat(chat.id)
  }

  // Resizable sidebar drag logic
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null)

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!dragRef.current) return
    const delta = e.clientX - dragRef.current.startX
    const newWidth = Math.max(200, Math.min(480, dragRef.current.startWidth + delta))
    setChatListWidth(newWidth)
  }, [setChatListWidth])

  const handleMouseUp = useCallback(() => {
    dragRef.current = null
    document.removeEventListener('mousemove', handleMouseMove)
    document.removeEventListener('mouseup', handleMouseUp)
    document.body.style.userSelect = ''
    document.body.style.cursor = ''
  }, [handleMouseMove])

  const startDrag = useCallback((e: React.MouseEvent) => {
    e.preventDefault()
    dragRef.current = { startX: e.clientX, startWidth: chatListWidth }
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    document.body.style.userSelect = 'none'
    document.body.style.cursor = 'col-resize'
  }, [chatListWidth, handleMouseMove, handleMouseUp])

  useEffect(() => {
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [handleMouseMove, handleMouseUp])

  if (viewMode === 'kanban') {
    return (
      <div className="flex h-full overflow-hidden">
        <div className="flex-1 flex flex-col overflow-hidden min-w-0">
          <KanbanBoard onSelect={handleSelectChat} />
        </div>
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
      {/* Left: chat list — hidden in focus mode or on mobile when chat selected */}
      {!focusMode && (
        <div
          style={{ '--chat-w': `${chatListWidth}px` } as React.CSSProperties}
          className={`shrink-0 border-r border-[var(--kr-border)] bg-[var(--kr-surface)] flex flex-col overflow-hidden
            w-full md:w-[var(--chat-w)]
            ${selectedChatId ? 'hidden md:flex' : 'flex'}`}
        >
          <ChatList selectedId={selectedChatId} onSelect={handleSelectChat} />
        </div>
      )}

      {/* Drag handle — only in list mode when not in focus mode */}
      {!focusMode && (
        <div
          onMouseDown={startDrag}
          title="Drag to resize"
          className="w-1 shrink-0 cursor-col-resize group relative hidden md:block"
        >
          <div className="absolute inset-0 group-hover:bg-[var(--kr-accent,#00e5ff)]/20 transition-colors" />
        </div>
      )}

      {/* Center: conversation */}
      <div
        className={`flex-1 flex flex-col overflow-hidden
          ${!selectedChatId && !focusMode ? 'hidden md:flex' : 'flex'}`}
      >
        <ConversationView chat={selectedChat} onBack={() => setSelectedChat(null)} />
      </div>

      {/* Right: stats sidebar — collapsible, hidden in focus mode */}
      {!focusMode && (
        statsSidebarOpen ? (
          <div className="w-[320px] shrink-0 border-l border-[var(--kr-border)] bg-[var(--kr-surface)] overflow-y-auto hidden lg:block">
            <StatsSidebar onCollapse={toggleStatsSidebar} />
          </div>
        ) : (
          <button
            onClick={toggleStatsSidebar}
            title="Show live stats"
            aria-label="Show live stats"
            className="hidden lg:flex w-9 shrink-0 border-l border-[var(--kr-border)] bg-[var(--kr-surface)] flex-col items-center gap-3 pt-5 text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors group"
          >
            <span className="text-xs leading-none">‹</span>
            <span
              className="font-mono text-[9px] uppercase tracking-widest"
              style={{ writingMode: 'vertical-rl' }}
            >
              Stats
            </span>
          </button>
        )
      )}
    </div>
  )
}
