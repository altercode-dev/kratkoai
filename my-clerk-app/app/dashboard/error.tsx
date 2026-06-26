'use client'

import { useEffect } from 'react'

export default function DashboardError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    // Surface the real cause in the console for debugging instead of a blank page.
    console.error('[dashboard] render error:', error)
  }, [error])

  return (
    <div className="flex h-full items-center justify-center p-8">
      <div className="max-w-md w-full bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-6 text-center space-y-4">
        <div className="mx-auto w-10 h-10 rounded-full bg-[#ff4d6a]/10 border border-[#ff4d6a]/30 flex items-center justify-center">
          <span className="text-[#ff4d6a] text-lg">!</span>
        </div>
        <div className="space-y-1">
          <h2 className="font-mono text-sm font-bold text-[var(--kr-text)]">Something went wrong</h2>
          <p className="font-mono text-[11px] text-[var(--kr-text-3)] leading-relaxed">
            This view failed to render. Your data is safe — try again. If it keeps happening, send altercode-dev the message below.
          </p>
        </div>
        {error?.message && (
          <pre className="text-left font-mono text-[10px] text-[var(--kr-text-3)] bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-lg px-3 py-2 overflow-auto max-h-32 whitespace-pre-wrap break-words">
            {error.message}
          </pre>
        )}
        <button
          onClick={reset}
          className="font-mono text-[10px] uppercase tracking-wider px-4 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 transition-colors"
        >
          Retry
        </button>
      </div>
    </div>
  )
}
