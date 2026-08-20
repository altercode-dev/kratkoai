'use client'

import { useEffect, useRef, useState, useCallback } from 'react'
import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'
import { useChats, useUpdateStatus } from '@/hooks/use-chats'
import { useWebSocket } from '@/hooks/use-websocket'
import { useNewChatAlert } from '@/hooks/use-new-chat-alert'
import { useFaviconBadge } from '@/hooks/use-favicon-badge'
import { ChatItem } from './chat-item'
import { tagColor } from '@/lib/utils'
import type { Chat, ChatStatus } from '@/types'

function exportCsv(chats: Chat[]) {
  const escape = (v: string) => `"${v.replace(/"/g, '""')}"`
  const header = ['ID', 'Sender', 'Status', 'Priority', 'Category', 'Last Message', 'Timestamp']
  const rows = chats.map((c) => {
    const last = c.messages.at(-1)
    return [
      escape(c.id),
      escape(c.senderName),
      escape(c.status),
      escape(c.priority),
      escape(c.category),
      escape(last?.text ?? ''),
      escape(last ? new Date(last.timestamp).toISOString() : ''),
    ]
  })
  const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `chats-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

interface Props {
  selectedId: string | null
  onSelect: (chat: Chat) => void
}

export function ChatList({ selectedId, onSelect }: Props) {
  const t = useTranslations('chat')
  const tk = useTranslations('kanban')
  const {
    filter, setFilter, searchQuery, setSearchQuery, compactCards,
    availableTags, chatTags, tagFilter, setTagFilter, viewMode, setViewMode,
    sortOrder, setSortOrder, pinnedChats,
    savedFilters, addSavedFilter, removeSavedFilter,
  } = useStore()
  const updateStatus = useUpdateStatus()
  const [bulkSelected, setBulkSelected] = useState<Set<string>>(new Set())
  const hasUnread = useStore((s) => s.hasUnread)
  const setHasUnread = useStore((s) => s.setHasUnread)
  useFaviconBadge(hasUnread)

  // Clear unread badge when user selects a chat
  const wrappedOnSelect = useCallback((chat: Chat) => {
    setHasUnread(false)
    onSelect(chat)
  }, [onSelect, setHasUnread])

  const STATUS_TABS: Array<{ label: string; value: 'all' | ChatStatus }> = [
    { label: t('all'),    value: 'all' },
    { label: t('new'),    value: 'new' },
    { label: t('active'), value: 'processing' },
    { label: t('done'),   value: 'resolved' },
  ]
  const { data: chats, isLoading, error } = useChats(filter)
  useWebSocket()
  useNewChatAlert(chats)

  const usedTags = availableTags.filter((tag) =>
    Object.values(chatTags).some((tags) => tags.includes(tag))
  )

  const PRIORITY_RANK: Record<string, number> = { P1: 0, P2: 1, P3: 2 }
  const NEXT_SORT: Record<string, 'newest' | 'oldest' | 'priority'> = { newest: 'oldest', oldest: 'priority', priority: 'newest' }
  const SORT_ICON: Record<string, string> = { newest: '↓', oldest: '↑', priority: '!' }
  const SORT_TITLE: Record<string, string> = { newest: t('sortNewest'), oldest: t('sortOldest'), priority: t('sortPriority') }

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
  }).slice().sort((a, b) => {
    if (sortOrder === 'oldest') return a.updatedAt - b.updatedAt
    if (sortOrder === 'priority') return (PRIORITY_RANK[a.priority] ?? 3) - (PRIORITY_RANK[b.priority] ?? 3)
    return b.updatedAt - a.updatedAt
  })

  // Pinned chats float to top
  const pinned = filtered?.filter((c) => pinnedChats.includes(c.id)) ?? []
  const unpinned = filtered?.filter((c) => !pinnedChats.includes(c.id)) ?? []
  const ordered = [...pinned, ...unpinned]

  function saveCurrentFilter() {
    const statusLabel = filter === 'all' ? 'All' : filter
    const tagLabel = tagFilter ? ` · ${tagFilter}` : ''
    addSavedFilter(`${statusLabel}${tagLabel}`, filter, tagFilter)
  }

  // Stable refs so the key listener doesn't re-register on every render
  const orderedRef = useRef(ordered)
  useEffect(() => { orderedRef.current = ordered }, [ordered])
  const selectedIdRef = useRef(selectedId)
  useEffect(() => { selectedIdRef.current = selectedId }, [selectedId])
  const onSelectRef = useRef(wrappedOnSelect)
  useEffect(() => { onSelectRef.current = wrappedOnSelect }, [wrappedOnSelect])

  // J/K keyboard navigation
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const active = document.activeElement as HTMLElement | null
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.isContentEditable)) return
      if (e.key !== 'j' && e.key !== 'k') return
      const list = orderedRef.current
      if (!list.length) return
      e.preventDefault()
      const cur = list.findIndex((c) => c.id === selectedIdRef.current)
      const next = e.key === 'j'
        ? Math.min(cur < 0 ? 0 : cur + 1, list.length - 1)
        : Math.max(cur <= 0 ? 0 : cur - 1, 0)
      const target = list[cur < 0 ? 0 : next]
      if (target) onSelectRef.current(target)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Scroll selected chat into view on navigation
  useEffect(() => {
    if (!selectedId) return
    requestAnimationFrame(() => {
      document.querySelector(`[data-chat-id="${selectedId}"]`)
        ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
    })
  }, [selectedId])

  // Auto-select the highest-priority open lead once on first load (desktop/tablet
  // only, where the conversation pane sits beside the list). Rule-based for now:
  // priority (P1>P2>P3) → most SLA-at-risk → longest waiting. A future ML model
  // (e.g. CatBoost) can replace this ranking once we have labeled outcome data.
  const didAutoSelect = useRef(false)
  useEffect(() => {
    if (didAutoSelect.current) return
    if (selectedId) { didAutoSelect.current = true; return }
    if (!chats || chats.length === 0) return
    // Only when the two-pane layout is active — never jump into a chat on mobile.
    if (typeof window === 'undefined' || !window.matchMedia('(min-width: 768px)').matches) return

    const rank = (p: string) => (p === 'P1' ? 0 : p === 'P2' ? 1 : p === 'P3' ? 2 : 3)
    const OPEN = new Set<ChatStatus>(['new', 'processing', 'escalated'])
    const now = Date.now()
    const slaLeft = (c: Chat) => c.slaMinutes - (now - c.updatedAt) / 60000

    const openLeads = chats.filter((c) => OPEN.has(c.status))
    const pool = openLeads.length > 0 ? openLeads : chats
    const best = pool.slice().sort((a, b) => {
      const byPriority = rank(a.priority) - rank(b.priority)
      if (byPriority !== 0) return byPriority
      const bySla = slaLeft(a) - slaLeft(b)        // most at-risk first
      if (bySla !== 0) return bySla
      return a.updatedAt - b.updatedAt              // waiting longest first
    })[0]

    if (best) {
      didAutoSelect.current = true
      wrappedOnSelect(best)
    }
  }, [chats, selectedId, wrappedOnSelect])

  // Bulk selection helpers
  const toggleBulkSelect = useCallback((e: React.MouseEvent, chatId: string) => {
    e.stopPropagation()
    setBulkSelected((prev) => {
      const next = new Set(prev)
      next.has(chatId) ? next.delete(chatId) : next.add(chatId)
      return next
    })
  }, [])

  const clearBulk = useCallback(() => setBulkSelected(new Set()), [])

  const bulkResolveAll = useCallback(() => {
    bulkSelected.forEach((id) => updateStatus.mutate({ chatId: id, status: 'resolved' }))
    clearBulk()
  }, [bulkSelected, updateStatus, clearBulk])

  const bulkExport = useCallback(() => {
    const selected = ordered.filter((c) => bulkSelected.has(c.id))
    exportCsv(selected)
    clearBulk()
  }, [bulkSelected, ordered, clearBulk])

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-[var(--kr-border)] space-y-2">
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder={t('searchPlaceholder')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 min-w-0 bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-md px-3 py-1.5 text-xs font-mono text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40"
          />
          {/* Sort toggle */}
          <button
            onClick={() => setSortOrder(NEXT_SORT[sortOrder])}
            title={SORT_TITLE[sortOrder]}
            aria-label={SORT_TITLE[sortOrder]}
            className="w-7 h-7 flex items-center justify-center rounded-lg font-mono text-[11px] font-bold text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors shrink-0"
          >
            {SORT_ICON[sortOrder]}
          </button>
          {/* Save filter bookmark */}
          <button
            onClick={saveCurrentFilter}
            title={t('saveFilter')}
            aria-label={t('saveFilter')}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors shrink-0"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 21l-7-5-7 5V5a2 2 0 012-2h10a2 2 0 012 2z"/>
            </svg>
          </button>
          {/* Export CSV */}
          {filtered && filtered.length > 0 && (
            <button
              onClick={() => exportCsv(filtered)}
              title="Export to CSV"
              aria-label="Export chats to CSV"
              className="w-7 h-7 flex items-center justify-center rounded-lg text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors shrink-0"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" />
              </svg>
            </button>
          )}
          {/* View toggle */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setViewMode('list')}
              title={tk('listView')}
              aria-label={tk('listView')}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#00e5ff]/10 text-[#00e5ff]'
                  : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" />
                <line x1="3" y1="6" x2="3.01" y2="6" /><line x1="3" y1="12" x2="3.01" y2="12" /><line x1="3" y1="18" x2="3.01" y2="18" />
              </svg>
            </button>
            <button
              onClick={() => setViewMode('kanban')}
              title={tk('kanbanView')}
              aria-label={tk('kanbanView')}
              className={`w-7 h-7 flex items-center justify-center rounded-lg transition-colors ${
                viewMode === 'kanban'
                  ? 'bg-[#00e5ff]/10 text-[#00e5ff]'
                  : 'text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)]'
              }`}
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="18" rx="1" /><rect x="14" y="3" width="7" height="11" rx="1" />
              </svg>
            </button>
          </div>
        </div>

        {/* Saved filter chips */}
        {savedFilters.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {savedFilters.map((sf) => (
              <span key={sf.id} className="flex items-center gap-0.5 font-mono text-[9px] rounded border border-[var(--kr-border)] overflow-hidden">
                <button
                  onClick={() => { setFilter(sf.status); setTagFilter(sf.tag) }}
                  className="px-1.5 py-0.5 text-[var(--kr-text-2)] hover:bg-[var(--kr-surface-2)] transition-colors"
                >
                  {sf.name}
                </button>
                <button
                  onClick={() => removeSavedFilter(sf.id)}
                  className="px-1 py-0.5 text-[var(--kr-text-3)] hover:text-[#ff4d6a] hover:bg-[var(--kr-surface-2)] transition-colors"
                  aria-label="Remove saved filter"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Tag filter pills */}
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

      {/* Bulk action bar */}
      {bulkSelected.size > 0 && (
        <div className="flex items-center gap-2 px-3 py-2 bg-[#7b5ea7]/10 border-b border-[#7b5ea7]/30 text-[var(--kr-text)] font-mono text-[10px]">
          <span className="flex-1 text-[#7b5ea7] font-semibold">{bulkSelected.size} selected</span>
          <button
            onClick={bulkResolveAll}
            className="px-2 py-1 rounded bg-[#00c48c]/15 text-[#00c48c] hover:bg-[#00c48c]/25 transition-colors"
          >
            Resolve all
          </button>
          <button
            onClick={bulkExport}
            className="px-2 py-1 rounded bg-[#00e5ff]/10 text-[#00e5ff] hover:bg-[#00e5ff]/20 transition-colors"
          >
            Export
          </button>
          <button
            onClick={clearBulk}
            className="px-1.5 py-1 rounded text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:bg-[var(--kr-surface-2)] transition-colors"
          >
            ✕
          </button>
        </div>
      )}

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

        {ordered.length === 0 && !isLoading && (
          <div className="flex flex-col items-center justify-center gap-3 py-16 px-6 select-none">
            <svg width="56" height="56" viewBox="0 0 56 56" fill="none" xmlns="http://www.w3.org/2000/svg">
              <rect width="56" height="56" rx="16" fill="var(--kr-surface-2)" />
              <path d="M14 20a4 4 0 014-4h20a4 4 0 014 4v12a4 4 0 01-4 4H24l-6 4v-4h-4a4 4 0 01-4-4V20z" stroke="var(--kr-text-3)" strokeWidth="1.5" strokeLinejoin="round" fill="none"/>
              <line x1="20" y1="24" x2="36" y2="24" stroke="var(--kr-text-3)" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="20" y1="28" x2="30" y2="28" stroke="var(--kr-text-3)" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <div className="text-center space-y-1">
              <p className="font-mono text-xs font-semibold text-[var(--kr-text-2)]">
                {searchQuery || tagFilter ? 'No matches found' : t('noChats')}
              </p>
              <p className="font-mono text-[10px] text-[var(--kr-text-3)]">
                {searchQuery
                  ? `No chats matching "${searchQuery}"`
                  : tagFilter
                    ? `No chats tagged "${tagFilter}"`
                    : filter !== 'all'
                      ? 'Try switching to "All" to see everything'
                      : 'New chats from Telegram will appear here'}
              </p>
            </div>
            {(searchQuery || tagFilter) && (
              <button
                onClick={() => { setSearchQuery(''); setTagFilter(null) }}
                className="font-mono text-[10px] px-3 py-1 rounded border border-[var(--kr-border)] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)] transition-colors"
              >
                Clear filters
              </button>
            )}
          </div>
        )}

        {/* Pinned section divider */}
        {pinned.length > 0 && (
          <>
            <div className="px-4 py-1.5 font-mono text-[9px] uppercase tracking-widest text-[#f5c542] bg-[#f5c542]/5 border-b border-[var(--kr-border)] flex items-center gap-1.5">
              <span>★</span>
              <span>{t('pinned')}</span>
            </div>
            {pinned.map((chat) => (
              <ChatItem
                key={chat.id}
                chat={chat}
                selected={chat.id === selectedId}
                compact={compactCards}
                onSelect={() => wrappedOnSelect(chat)}
                isChecked={bulkSelected.has(chat.id)}
                onToggleCheck={(e) => toggleBulkSelect(e, chat.id)}
              />
            ))}
            {unpinned.length > 0 && (
              <div className="px-4 py-1.5 font-mono text-[9px] uppercase tracking-widest text-[var(--kr-text-3)] border-b border-[var(--kr-border)]">
                {t('all')}
              </div>
            )}
          </>
        )}

        {unpinned.map((chat) => (
          <ChatItem
            key={chat.id}
            chat={chat}
            selected={chat.id === selectedId}
            compact={compactCards}
            onSelect={() => wrappedOnSelect(chat)}
            isChecked={bulkSelected.has(chat.id)}
            onToggleCheck={(e) => toggleBulkSelect(e, chat.id)}
          />
        ))}
      </div>
    </div>
  )
}
