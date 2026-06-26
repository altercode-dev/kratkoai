'use client'

import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { ChatStatus, CannedResponse, Note } from '@/types'

type Filter = 'all' | ChatStatus

export interface SavedFilter {
  id: string
  name: string
  status: Filter
  tag: string | null
}

const DEFAULT_CANNED: CannedResponse[] = [
  { id: '1', label: 'Greeting',    text: 'Hello! Thank you for reaching out. How can I help you today?' },
  { id: '2', label: 'On it',       text: "I understand your concern and I'm looking into this for you right now." },
  { id: '3', label: 'Please wait', text: "Thank you for your patience. I'll get back to you shortly." },
  { id: '4', label: 'Resolved',    text: "I'm glad we could resolve this for you! Is there anything else I can help with?" },
  { id: '5', label: 'Escalating',  text: "I'm escalating this to our specialist team who will contact you soon." },
]

const DEFAULT_TAGS = ['bug', 'billing', 'urgent', 'follow-up', 'vip', 'refund', 'technical', 'feature']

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
  chatTags: Record<string, string[]>
  availableTags: string[]
  tagFilter: string | null
  chatNotes: Record<string, Note[]>
  viewMode: 'list' | 'kanban'
  sortOrder: 'newest' | 'oldest' | 'priority'
  locale: 'en' | 'ru' | 'tr'
  aiTone: string
  aiLanguage: string
  aiThreshold: number
  aiAutoDraft: boolean
  // New fields
  pinnedChats: string[]
  chatDrafts: Record<string, string>
  savedFilters: SavedFilter[]
  accentColor: string
  soundAlert: boolean
  pushNotificationsEnabled: boolean
  focusMode: boolean
  chatListWidth: number
  wsConnected: boolean
  // Actions
  setSelectedChat: (id: string | null) => void
  setFilter: (f: Filter) => void
  setSearchQuery: (q: string) => void
  toggleStatsSidebar: () => void
  setAutoRefresh: (v: boolean) => void
  setCompactCards: (v: boolean) => void
  setCommandPaletteOpen: (open: boolean) => void
  setHasUnread: (v: boolean) => void
  setCannedResponses: (responses: CannedResponse[]) => void
  addTag: (chatId: string, tag: string) => void
  removeTag: (chatId: string, tag: string) => void
  addAvailableTag: (tag: string) => void
  removeAvailableTag: (tag: string) => void
  setTagFilter: (tag: string | null) => void
  addNote: (chatId: string, note: Note) => void
  deleteNote: (chatId: string, noteId: string) => void
  setViewMode: (mode: 'list' | 'kanban') => void
  setSortOrder: (order: 'newest' | 'oldest' | 'priority') => void
  setLocale: (locale: 'en' | 'ru' | 'tr') => void
  setAiTone: (v: string) => void
  setAiLanguage: (v: string) => void
  setAiThreshold: (v: number) => void
  setAiAutoDraft: (v: boolean) => void
  // New actions
  togglePin: (chatId: string) => void
  setDraftForChat: (chatId: string, draft: string) => void
  clearDraftForChat: (chatId: string) => void
  addSavedFilter: (name: string, status: Filter, tag: string | null) => void
  removeSavedFilter: (id: string) => void
  setAccentColor: (color: string) => void
  setSoundAlert: (v: boolean) => void
  setPushNotificationsEnabled: (v: boolean) => void
  setFocusMode: (v: boolean) => void
  setChatListWidth: (width: number) => void
  setWsConnected: (v: boolean) => void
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
      chatTags: {},
      availableTags: DEFAULT_TAGS,
      tagFilter: null,
      chatNotes: {},
      viewMode: 'list',
      sortOrder: 'newest',
      locale: 'en',
      aiTone: 'Friendly & Professional',
      aiLanguage: 'Auto-detect',
      aiThreshold: 70,
      aiAutoDraft: true,
      pinnedChats: [],
      chatDrafts: {},
      savedFilters: [],
      accentColor: '#00e5ff',
      soundAlert: true,
      pushNotificationsEnabled: false,
      focusMode: false,
      chatListWidth: 300,
      wsConnected: false,
      setSelectedChat: (id) => set({ selectedChatId: id }),
      setFilter: (filter) => set({ filter }),
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      toggleStatsSidebar: () => set((s) => ({ statsSidebarOpen: !s.statsSidebarOpen })),
      setAutoRefresh: (v) => set({ autoRefresh: v }),
      setCompactCards: (v) => set({ compactCards: v }),
      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      setHasUnread: (v) => set({ hasUnread: v }),
      setCannedResponses: (cannedResponses) => set({ cannedResponses }),
      addTag: (chatId, tag) => set((s) => {
        const current = s.chatTags[chatId] ?? []
        if (current.includes(tag)) return s
        const availableTags = s.availableTags.includes(tag)
          ? s.availableTags
          : [...s.availableTags, tag]
        return { chatTags: { ...s.chatTags, [chatId]: [...current, tag] }, availableTags }
      }),
      removeTag: (chatId, tag) => set((s) => ({
        chatTags: { ...s.chatTags, [chatId]: (s.chatTags[chatId] ?? []).filter((t) => t !== tag) },
      })),
      addAvailableTag: (tag) => set((s) =>
        s.availableTags.includes(tag) ? s : { availableTags: [...s.availableTags, tag] }
      ),
      removeAvailableTag: (tag) => set((s) => ({
        availableTags: s.availableTags.filter((t) => t !== tag),
      })),
      setTagFilter: (tagFilter) => set({ tagFilter }),
      addNote: (chatId, note) => set((s) => ({
        chatNotes: { ...s.chatNotes, [chatId]: [...(s.chatNotes[chatId] ?? []), note] },
      })),
      deleteNote: (chatId, noteId) => set((s) => ({
        chatNotes: { ...s.chatNotes, [chatId]: (s.chatNotes[chatId] ?? []).filter((n) => n.id !== noteId) },
      })),
      setViewMode: (viewMode) => set({ viewMode }),
      setSortOrder: (sortOrder) => set({ sortOrder }),
      setLocale: (locale) => set({ locale }),
      setAiTone: (aiTone) => set({ aiTone }),
      setAiLanguage: (aiLanguage) => set({ aiLanguage }),
      setAiThreshold: (aiThreshold) => set({ aiThreshold }),
      setAiAutoDraft: (aiAutoDraft) => set({ aiAutoDraft }),
      togglePin: (chatId) => set((s) => ({
        pinnedChats: s.pinnedChats.includes(chatId)
          ? s.pinnedChats.filter((id) => id !== chatId)
          : [...s.pinnedChats, chatId],
      })),
      setDraftForChat: (chatId, draft) => set((s) => ({
        chatDrafts: { ...s.chatDrafts, [chatId]: draft },
      })),
      clearDraftForChat: (chatId) => set((s) => ({
        chatDrafts: Object.fromEntries(
          Object.entries(s.chatDrafts).filter(([k]) => k !== chatId)
        ),
      })),
      addSavedFilter: (name, status, tag) => set((s) => ({
        savedFilters: [...s.savedFilters, { id: Date.now().toString(), name, status, tag }],
      })),
      removeSavedFilter: (id) => set((s) => ({
        savedFilters: s.savedFilters.filter((f) => f.id !== id),
      })),
      setAccentColor: (accentColor) => set({ accentColor }),
      setSoundAlert: (soundAlert) => set({ soundAlert }),
      setPushNotificationsEnabled: (pushNotificationsEnabled) => set({ pushNotificationsEnabled }),
      setFocusMode: (focusMode) => set({ focusMode }),
      setChatListWidth: (chatListWidth) => set({ chatListWidth }),
      setWsConnected: (wsConnected) => set({ wsConnected }),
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
        chatTags: s.chatTags,
        availableTags: s.availableTags,
        chatNotes: s.chatNotes,
        viewMode: s.viewMode,
        sortOrder: s.sortOrder,
        locale: s.locale,
        aiTone: s.aiTone,
        aiLanguage: s.aiLanguage,
        aiThreshold: s.aiThreshold,
        aiAutoDraft: s.aiAutoDraft,
        pinnedChats: s.pinnedChats,
        chatDrafts: s.chatDrafts,
        savedFilters: s.savedFilters,
        accentColor: s.accentColor,
        soundAlert: s.soundAlert,
        pushNotificationsEnabled: s.pushNotificationsEnabled,
        chatListWidth: s.chatListWidth,
        // focusMode intentionally not persisted
      }),
    }
  )
)
