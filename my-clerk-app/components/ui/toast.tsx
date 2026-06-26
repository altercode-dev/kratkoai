'use client'

import { useToastStore, type ToastType } from '@/stores/toast'

const ACCENT: Record<ToastType, string> = {
  success: '#00c48c',
  error:   '#ff4d6a',
  info:    '#00e5ff',
}

const ICON: Record<ToastType, string> = {
  success: '✓',
  error:   '✕',
  info:    'i',
}

export function ToastContainer() {
  const { toasts, remove } = useToastStore()

  if (toasts.length === 0) return null

  return (
    <div
      role="region"
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-6 right-6 z-[9999] flex flex-col gap-2 pointer-events-none"
    >
      {toasts.map((toast) => {
        const color = ACCENT[toast.type]
        return (
          <div
            key={toast.id}
            style={{
              borderLeftColor: color,
              animation: 'toast-slide-in 0.15s ease-out',
            }}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border border-[var(--kr-border)] border-l-2 bg-[var(--kr-surface)] shadow-2xl min-w-[200px] max-w-xs"
          >
            <span
              style={{ color, border: `1px solid ${color}33` }}
              className="w-5 h-5 rounded-full flex items-center justify-center font-mono text-[10px] font-bold shrink-0"
            >
              {ICON[toast.type]}
            </span>
            <span className="font-mono text-xs text-[var(--kr-text)] flex-1 leading-snug">
              {toast.message}
            </span>
            <button
              onClick={() => remove(toast.id)}
              aria-label="Dismiss"
              className="font-mono text-[11px] text-[var(--kr-text-3)] hover:text-[var(--kr-text)] transition-colors leading-none shrink-0"
            >
              ×
            </button>
          </div>
        )
      })}
    </div>
  )
}
