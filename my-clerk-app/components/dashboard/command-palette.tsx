'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useStore } from '@/stores/ui'

type Action = {
  id: string
  label: string
  group: string
  onRun: () => void
}

export function CommandPalette() {
  const router = useRouter()
  const { setFilter, toggleStatsSidebar, commandPaletteOpen: open, setCommandPaletteOpen } = useStore()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  function setOpen(v: boolean | ((prev: boolean) => boolean)) {
    const next = typeof v === 'function' ? v(open) : v
    setCommandPaletteOpen(next)
  }

  const actions: Action[] = [
    { id: 'nav-dashboard',             label: 'Go to Dashboard',      group: 'Navigate', onRun: () => router.push('/dashboard') },
    { id: 'nav-analytics',             label: 'Go to Analytics',      group: 'Navigate', onRun: () => router.push('/dashboard/analytics') },
    { id: 'nav-knowledge',             label: 'Go to Knowledge Base', group: 'Navigate', onRun: () => router.push('/dashboard/knowledge') },
    { id: 'nav-settings',              label: 'Go to Settings',       group: 'Navigate', onRun: () => router.push('/dashboard/settings') },
    { id: 'nav-settings-ai',           label: 'Go to AI Settings',    group: 'Navigate', onRun: () => router.push('/dashboard/settings/ai') },
    { id: 'nav-settings-integrations', label: 'Go to Integrations',   group: 'Navigate', onRun: () => router.push('/dashboard/settings/integrations') },
    { id: 'filter-all',      label: 'Show All Chats',      group: 'Filter', onRun: () => { setFilter('all');        router.push('/dashboard') } },
    { id: 'filter-new',      label: 'Show New Chats',      group: 'Filter', onRun: () => { setFilter('new');        router.push('/dashboard') } },
    { id: 'filter-active',   label: 'Show Active Chats',   group: 'Filter', onRun: () => { setFilter('processing'); router.push('/dashboard') } },
    { id: 'filter-resolved', label: 'Show Resolved Chats', group: 'Filter', onRun: () => { setFilter('resolved');   router.push('/dashboard') } },
    { id: 'view-stats', label: 'Toggle Stats Sidebar', group: 'View', onRun: toggleStatsSidebar },
  ]

  const filtered = query.trim()
    ? actions.filter((a) => a.label.toLowerCase().includes(query.toLowerCase()))
    : actions

  // Global Ctrl+K / Cmd+K toggle
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'k' && (e.ctrlKey || e.metaKey)) {
        e.preventDefault()
        setOpen((v) => !v)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Focus input on open, reset state on close
  useEffect(() => {
    if (open) {
      setQuery('')
      setSelected(0)
      requestAnimationFrame(() => inputRef.current?.focus())
    }
  }, [open])

  // Reset selection when query changes
  useEffect(() => { setSelected(0) }, [query])

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelected((s) => Math.min(s + 1, filtered.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelected((s) => Math.max(s - 1, 0))
    } else if (e.key === 'Enter') {
      filtered[selected]?.onRun()
      setOpen(false)
    } else if (e.key === 'Escape') {
      setOpen(false)
    }
  }

  function run(action: Action) {
    action.onRun()
    setOpen(false)
  }

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[100] flex items-start justify-center pt-[18vh] bg-black/60 backdrop-blur-sm"
      onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false) }}
    >
      <div className="w-full max-w-lg mx-4 bg-[#111318] border border-[#1f2533] rounded-xl shadow-2xl overflow-hidden">

        {/* Search input row */}
        <div className="flex items-center gap-3 px-4 border-b border-[#1f2533]">
          <svg className="w-4 h-4 text-[#6b7a90] shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-4.35-4.35M17 11A6 6 0 1 1 5 11a6 6 0 0 1 12 0z" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a command..."
            className="flex-1 bg-transparent py-4 text-sm font-mono text-[#e8eaf2] placeholder-[#6b7a90] focus:outline-none"
          />
          <kbd className="text-[10px] font-mono text-[#6b7a90] border border-[#1f2533] rounded px-1.5 py-0.5 shrink-0">
            ESC
          </kbd>
        </div>

        {/* Results */}
        <div className="max-h-72 overflow-y-auto py-1">
          {filtered.length === 0 && (
            <p className="px-4 py-3 text-xs font-mono text-[#6b7a90]">No commands found</p>
          )}
          {filtered.map((action, i) => {
            const showGroup = i === 0 || filtered[i - 1].group !== action.group
            return (
              <div key={action.id}>
                {showGroup && (
                  <p className="px-4 pt-3 pb-1 text-[10px] font-mono uppercase tracking-widest text-[#6b7a90]">
                    {action.group}
                  </p>
                )}
                <button
                  className={`w-full text-left px-4 py-2.5 text-sm font-mono transition-colors ${
                    i === selected
                      ? 'bg-[#00e5ff]/10 text-[#00e5ff]'
                      : 'text-[#e8eaf2] hover:bg-[#181c24]'
                  }`}
                  onMouseEnter={() => setSelected(i)}
                  onClick={() => run(action)}
                >
                  {action.label}
                </button>
              </div>
            )
          })}
        </div>

        {/* Footer hints */}
        <div className="px-4 py-2.5 border-t border-[#1f2533] flex gap-4 text-[10px] font-mono text-[#6b7a90]">
          <span><kbd className="border border-[#1f2533] rounded px-1 mr-1">↑↓</kbd>navigate</span>
          <span><kbd className="border border-[#1f2533] rounded px-1 mr-1">↵</kbd>run</span>
          <span><kbd className="border border-[#1f2533] rounded px-1 mr-1">ESC</kbd>close</span>
        </div>
      </div>
    </div>
  )
}
