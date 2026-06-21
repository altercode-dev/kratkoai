'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChatStatus, CannedResponse } from '@/types'

type Filter = 'all' | ChatStatus

const DEFAULT_CANNED: CannedResponse[] = [
  { id: '1', label: 'Greeting',     text: 'Hello! Thank you for reaching out. How can I help you today?' },
  { id: '2', label: 'On it',        text: 'I understand your concern and I\'m looking into this for you right now.' },
  { id: '3', label: 'Please wait',  text: 'Thank you for your patience. I\'ll get back to you shortly.' },
  { id: '4', label: 'Resolved',     text: 'I\'m glad we could resolve this for you! Is there anything else I can help with?' },
  { id: '5', label: 'Escalating',   text: 'I\'m escalating this to our specialist team who will contact you soon.' },
]

interface UIState {
  selectedChatId: string | null
  filter: Filter
  searchQuery: string
  statsSidebarOpen: boolean
  autoRefresh: boolean
  compactCards: boolean
  commandPaletteOpen: boolean
  hasUnread: boolean
  cannedResponses: CannedResponse[]
  setSelectedChat: (id: string | null) => void
  setFilter: (f: Filter) => void
  setSearchQuery: (q: string) => void
  toggleStatsSidebar: () => void
  setAutoRefresh: (v: boolean) => void
  setCompactCards: (v: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setHasUnread: (v: boolean) => void
  setCannedResponses: (responses: CannedResponse[]) => void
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
      cannedResponses: DEFAULT_CANNED,
      setSelectedChat: (id) => set({ selectedChatId: id }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleStatsSidebar: () => set((s) => ({ statsSidebarOpen: !s.statsSidebarOpen })),
      setAutoRefresh: (v) => set({ autoRefresh: v }),
      setCompactCards: (v) => set({ compactCards: v }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setHasUnread: (v) => set({ hasUnread: v }),
      setCannedResponses: (cannedResponses) => set({ cannedResponses }),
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
        cannedResponses: s.cannedResponses,
      }),
    }
  )
)
