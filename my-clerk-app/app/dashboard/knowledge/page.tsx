'use client'

import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import { createApi } from '@/lib/api'
import { useToastStore } from '@/stores/toast'
import type { KnowledgeSearchResult } from '@/types'

export default function KnowledgePage() {
  const { getToken } = useAuth()
  const queryClient = useQueryClient()
  const api = createApi(getToken)

  const { data, isLoading, isError } = useQuery({
    queryKey: ['knowledge'],
    queryFn: () => api.getKnowledge(),
  })

  const [content, setContent] = useState('')
  const [saved, setSaved] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchResults, setSearchResults] = useState<KnowledgeSearchResult[] | null>(null)
  const [searching, setSearching] = useState(false)
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const push = useToastStore((s) => s.push)

  useEffect(() => {
    if (data?.content !== undefined) setContent(data.content)
  }, [data?.content])

  // Debounced semantic search — fires 500ms after user stops typing
  useEffect(() => {
    if (searchTimer.current) clearTimeout(searchTimer.current)
    if (!searchQuery.trim()) {
      setSearchResults(null)
      return
    }
    searchTimer.current = setTimeout(async () => {
      setSearching(true)
      try {
        const res = await createApi(getToken).searchKnowledge(searchQuery.trim())
        setSearchResults(res.results)
      } catch {
        setSearchResults([])
      } finally {
        setSearching(false)
      }
    }, 500)
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery])

  const save = useMutation({
    mutationFn: (text: string) => api.saveKnowledge(text),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['knowledge'] })
      setSaved(true)
      setTimeout(() => setSaved(false), 2000)
      push('Knowledge base saved', 'success')
    },
    onError: () => push('Save failed — try again', 'error'),
  })

  if (isLoading) {
    return (
      <div className="p-8">
        <div className="h-64 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl animate-pulse" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="p-8">
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-8 text-center">
          <p className="font-mono text-xs text-[#ff4d6a] mb-1">Failed to load knowledge base</p>
          <p className="font-mono text-[10px] text-[var(--kr-text-3)]">Backend not connected — check Integrations settings</p>
        </div>
      </div>
    )
  }

  return (
    <div className="p-6 flex flex-col h-full gap-4">
      {/* Header */}
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] uppercase tracking-widest">Knowledge Base</h1>
          <p className="font-mono text-[10px] text-[var(--kr-text-3)] mt-0.5">
            This content is used by AI to generate reply suggestions
          </p>
        </div>
        <button
          onClick={() => save.mutate(content)}
          disabled={save.isPending || content === (data?.content ?? '')}
          className="font-mono text-[10px] px-4 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {save.isPending ? 'Saving…' : saved ? 'Saved ✓' : 'Save'}
        </button>
      </div>

      {/* Semantic search */}
      <div className="shrink-0 space-y-2">
        <div className="relative">
          <svg
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--kr-text-3)]"
            width="12" height="12" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/>
          </svg>
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Semantic search — ask a question or enter a keyword…"
            className="w-full pl-8 pr-4 py-2.5 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#00e5ff]/40 transition-colors"
          />
          {searching && (
            <span className="absolute right-3 top-1/2 -translate-y-1/2 font-mono text-[9px] text-[var(--kr-text-3)]">
              searching…
            </span>
          )}
        </div>

        {searchResults !== null && (
          <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl overflow-hidden">
            {searchResults.length === 0 ? (
              <p className="px-4 py-3 font-mono text-[10px] text-[var(--kr-text-3)]">No results found</p>
            ) : (
              <div className="divide-y divide-[var(--kr-border)]">
                {searchResults.map((r) => (
                  <div key={r.id} className="px-4 py-3 flex items-start gap-3">
                    <span
                      className="shrink-0 mt-0.5 font-mono text-[9px] font-bold px-1.5 py-0.5 rounded"
                      style={{
                        color: r.score >= 0.8 ? '#00c48c' : r.score >= 0.5 ? '#f5a623' : 'var(--kr-text-3)',
                        background: r.score >= 0.8 ? 'rgba(0,196,140,0.1)' : r.score >= 0.5 ? 'rgba(245,166,35,0.1)' : 'rgba(255,255,255,0.05)',
                      }}
                    >
                      {Math.round(r.score * 100)}%
                    </span>
                    <p className="font-mono text-xs text-[var(--kr-text)] leading-relaxed line-clamp-3">{r.content}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Editor */}
      <textarea
        value={content}
        onChange={(e) => { setContent(e.target.value); setSaved(false) }}
        placeholder={`Add your knowledge base content here.\n\nExamples:\n- Product FAQs\n- Return policy\n- Common troubleshooting steps\n- Escalation procedures`}
        className="flex-1 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl px-5 py-4 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] resize-none focus:outline-none focus:border-[#00e5ff]/40 leading-relaxed"
      />

      <div className="shrink-0 flex items-center justify-between">
        <span className="font-mono text-[9px] text-[var(--kr-text-3)]">
          {content.length} characters · {content.split('\n').filter(Boolean).length} lines
        </span>
        {save.isError && (
          <span className="font-mono text-[9px] text-[#ff4d6a]">Save failed — try again</span>
        )}
      </div>
    </div>
  )
}
