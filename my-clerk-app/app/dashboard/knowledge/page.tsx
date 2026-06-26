'use client'

import { useState, useEffect, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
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

  // AI test panel
  const [testQuery, setTestQuery] = useState('')
  const [testResult, setTestResult] = useState<string | null>(null)
  const [testConfidence, setTestConfidence] = useState<number | null>(null)
  const [testing, setTesting] = useState(false)
  const abortTest = useRef(false)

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

  async function handleTest() {
    if (!testQuery.trim() || testing) return
    abortTest.current = false
    setTesting(true)
    setTestResult('')
    setTestConfidence(null)

    try {
      const gen = createApi(getToken).streamSuggest(testQuery.trim())
      let accumulated = ''
      let next = await gen.next()
      while (!next.done) {
        if (abortTest.current) { await gen.return(0); break }
        accumulated += next.value
        setTestResult(accumulated)
        next = await gen.next()
      }
      if (!abortTest.current && typeof next.value === 'number') {
        setTestConfidence(next.value)
      }
    } catch {
      setTestResult('Could not reach the AI endpoint — make sure the backend is connected.')
    } finally {
      setTesting(false)
    }
  }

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

  const confidenceColor = testConfidence === null ? 'var(--kr-text-3)'
    : testConfidence >= 80 ? '#00c48c'
    : testConfidence >= 50 ? '#f5a623'
    : '#ff4d6a'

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

      {/* AI test panel */}
      <div className="shrink-0 bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl overflow-hidden">
        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-[var(--kr-border)]">
          <span className="font-mono text-[9px] uppercase tracking-widest text-[#7b5ea7]">✦ Test AI with this knowledge base</span>
          <span className="font-mono text-[9px] text-[var(--kr-text-3)] ml-auto">type a customer question → see what the AI replies</span>
        </div>
        <div className="flex gap-2 p-3">
          <input
            value={testQuery}
            onChange={(e) => setTestQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) handleTest() }}
            placeholder="e.g. How do I return a product?"
            className="flex-1 bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 font-mono text-xs text-[var(--kr-text)] placeholder-[var(--kr-text-3)] focus:outline-none focus:border-[#7b5ea7]/40 transition-colors"
          />
          <button
            onClick={testing ? () => { abortTest.current = true } : handleTest}
            disabled={!testQuery.trim() && !testing}
            className="font-mono text-[10px] px-4 py-2 rounded-lg bg-[#7b5ea7]/10 text-[#7b5ea7] border border-[#7b5ea7]/30 hover:bg-[#7b5ea7]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0"
          >
            {testing ? 'Stop ✕' : 'Ask AI →'}
          </button>
        </div>

        {testResult !== null && (
          <div className="px-4 pb-4 space-y-2">
            <div className="p-3 bg-[#7b5ea7]/8 border border-[#7b5ea7]/20 rounded-lg min-h-[48px]">
              <p className="font-mono text-xs text-[var(--kr-text)] leading-relaxed whitespace-pre-wrap">
                {testResult || <span className="text-[var(--kr-text-3)]">Generating…</span>}
                {testing && (
                  <span className="inline-block w-0.5 h-3.5 bg-[#7b5ea7] ml-0.5 align-middle animate-pulse" />
                )}
              </p>
            </div>
            {testConfidence !== null && (
              <div className="flex items-center gap-2">
                <span className="font-mono text-[9px] text-[var(--kr-text-3)]">Confidence</span>
                <div className="flex-1 h-1 bg-[var(--kr-border)] rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${testConfidence}%`, backgroundColor: confidenceColor }}
                  />
                </div>
                <span className="font-mono text-[9px] font-bold" style={{ color: confidenceColor }}>
                  {testConfidence}%
                </span>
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
