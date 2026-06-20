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
  setSelectedChat: (id: string | null) => void
  setFilter: (f: Filter) => void
  setSearchQuery: (q: string) => void
  toggleStatsSidebar: () => void
}

export const useStore = create<UIState>()(
  persist(
    (set) => ({
      selectedChatId: null,
      filter: 'all',
      searchQuery: '',
      statsSidebarOpen: true,
      setSelectedChat: (id) => set({ selectedChatId: id }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleStatsSidebar: () => set((s) => ({ statsSidebarOpen: !s.statsSidebarOpen })),
    }),
    { name: 'kratkoai-ui' }
  )
)
