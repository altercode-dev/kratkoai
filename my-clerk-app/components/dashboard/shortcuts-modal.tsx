'use client'

import { useEffect, useRef } from 'react'

interface Props {
  onClose: () => void
}

const SHORTCUTS = [
  { keys: ['⌘', 'K'],       action: 'Open command palette' },
  { keys: ['?'],              action: 'Show keyboard shortcuts' },
  { keys: ['J'],              action: 'Next chat in list' },
  { keys: ['K'],              action: 'Previous chat in list' },
  { keys: ['R'],              action: 'Focus reply box' },
  { keys: ['F'],              action: 'Toggle focus mode' },
  { keys: ['Enter'],          action: 'Send reply / save note' },
  { keys: ['Shift', 'Enter'], action: 'New line in reply' },
  { keys: ['Esc'],            action: 'Stop recording / close panel' },
  { keys: ['/'],              action: 'Snippet expander (in reply box)' },
  { keys: ['🎤'],             action: 'Voice input (Chrome/Edge only)' },
]

export function ShortcutsModal({ onClose }: Props) {
  const closeBtnRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeBtnRef.current?.focus()
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab') e.preventDefault() // trap focus — only one focusable element
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <div
      className="fixed inset-0 z-[9998] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="relative w-full max-w-sm bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--kr-border)]">
          <span id="shortcuts-title" className="font-mono text-[10px] uppercase tracking-widest text-[var(--kr-text-3)]">
            Keyboard Shortcuts
          </span>
          <button
            ref={closeBtnRef}
            onClick={onClose}
            className="font-mono text-sm text-[var(--kr-text-3)] hover:text-[var(--kr-text)] transition-colors leading-none"
            aria-label="Close keyboard shortcuts"
          >
            ×
          </button>
        </div>

        <div className="p-4 space-y-1">
          {SHORTCUTS.map(({ keys, action }) => (
            <div key={action} className="flex items-center justify-between gap-4 px-1 py-1.5">
              <span className="font-mono text-xs text-[var(--kr-text-2)]">{action}</span>
              <div className="flex items-center gap-1 shrink-0" aria-hidden="true">
                {keys.map((k, i) => (
                  <span key={i} className="font-mono text-[10px] border border-[var(--kr-border-2)] rounded px-1.5 py-0.5 text-[var(--kr-text-3)] bg-[var(--kr-bg)]">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="px-5 py-3 border-t border-[var(--kr-border)]">
          <p className="font-mono text-[9px] text-[var(--kr-text-3)] text-center" aria-hidden="true">Press Esc to close</p>
        </div>
      </div>
    </div>
  )
}
