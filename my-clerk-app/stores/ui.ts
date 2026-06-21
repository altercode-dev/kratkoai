'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChatStatus } from '@/types'

type Filter = 'all' | ChatStatus

interface UIState {
  selectedChatId: string | null
  filter: Filter
  searchQuery: string
  statsSidebarOpen: boolean
  autoRefresh: boolean
  compactCards: boolean
  commandPaletteOpen: boolean
  hasUnread: boolean
  setSelectedChat: (id: string | null) => void
  setFilter: (f: Filter) => void
  setSearchQuery: (q: string) => void
  toggleStatsSidebar: () => void
  setAutoRefresh: (v: boolean) => void
  setCompactCards: (v: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setHasUnread: (v: boolean) => void
}

export const useStore = create<UIState>()(
  persist(
    (set) => ({
      selectedChatId: null,
      filter: 'all',
      searchQuery: '',
      statsSidebarOpen: true,
      autoRefresh: true,
      compactCards: false,
      commandPaletteOpen: false,
      hasUnread: false,
      setSelectedChat: (id) => set({ selectedChatId: id }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleStatsSidebar: () => set((s) => ({ statsSidebarOpen: !s.statsSidebarOpen })),
      setAutoRefresh: (v) => set({ autoRefresh: v }),
      setCompactCards: (v) => set({ compactCards: v }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setHasUnread: (v) => set({ hasUnread: v }),
    }),
    {
      name: 'kratkoai-ui',
      partialize: (s) => ({
        filter: s.filter,
        statsSidebarOpen: s.statsSidebarOpen,
        selectedChatId: s.selectedChatId,
        searchQuery: s.searchQuery,
        autoRefresh: s.autoRefresh,
        compactCards: s.compactCards,
      }),
    }
  )
)
