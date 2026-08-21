'use client'

import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth/hooks'
import { createApi } from '@/lib/api'
import { useToastStore } from '@/stores/toast'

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
  const push = useToastStore((s) => s.push)

  useEffect(() => {
    if (data?.content !== undefined) setContent(data.content)
  }, [data?.content])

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
