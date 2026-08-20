'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'
import { useSettings, useSaveSettings } from '@/hooks/use-settings'

const TONES = ['Friendly & Professional', 'Formal', 'Concise', 'Empathetic']
const LANGUAGES = ['Russian (RU)', 'English (EN)', 'Auto-detect']

export default function AISettingsPage() {
  const t = useTranslations('ai')
  const { aiTone, setAiTone, aiLanguage, setAiLanguage, aiAutoDraft, setAiAutoDraft } = useStore()

  // Server-backed org settings (persisted to D1, shared across the team)
  const { data: settings, isLoading } = useSettings()
  const save = useSaveSettings()

  const autoReply = settings?.ai_auto_reply ?? true
  // Local mirror for smooth slider dragging; commit (save) on pointer/key release.
  const [thresholdDraft, setThresholdDraft] = useState<number | null>(null)
  const threshold = thresholdDraft ?? settings?.ai_confidence_threshold ?? 70

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">{t('title')}</h1>
      <div className="max-w-xl space-y-5">

        {/* Server-backed AI behaviour (saved to your workspace) */}
        <Field label="AI auto-reply">
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono text-[10px] text-[var(--kr-text-3)]">
              Let AI send replies automatically when confident enough.
            </span>
            <button
              role="switch"
              aria-checked={autoReply}
              disabled={isLoading || save.isPending}
              onClick={() => save.mutate({ ai_auto_reply: !autoReply })}
              className={`w-10 h-5 rounded-full transition-colors relative shrink-0 disabled:opacity-50 ${autoReply ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${autoReply ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </button>
          </div>
        </Field>

        <Field label={`AI confidence threshold: ${threshold}%`}>
          <input
            type="range"
            min={0}
            max={100}
            value={threshold}
            disabled={isLoading}
            onChange={(e) => setThresholdDraft(Number(e.target.value))}
            onPointerUp={() => save.mutate({ ai_confidence_threshold: threshold })}
            onKeyUp={() => save.mutate({ ai_confidence_threshold: threshold })}
            className="w-full accent-[#00e5ff] disabled:opacity-50"
          />
          <div className="flex justify-between font-mono text-[9px] text-[var(--kr-text-3)] mt-1">
            <span>0%</span>
            <span className="text-[var(--kr-text-3)]">
              {save.isPending ? 'Saving…' : save.isError ? 'Save failed' : 'Saved to workspace'}
            </span>
            <span>100%</span>
          </div>
        </Field>

        <Field label={t('tone')}>
          <div className="flex gap-2 flex-wrap">
            {TONES.map((tone) => (
              <button
                key={tone}
                onClick={() => setAiTone(tone)}
                className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
                  aiTone === tone
                    ? 'border-[#00e5ff]/60 text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:border-[var(--kr-border-2)]'
                }`}
              >
                {tone}
              </button>
            ))}
          </div>
        </Field>

        <Field label={t('language')}>
          <div className="flex gap-2 flex-wrap">
            {LANGUAGES.map((lang) => (
              <button
                key={lang}
                onClick={() => setAiLanguage(lang)}
                className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
                  aiLanguage === lang
                    ? 'border-[#00e5ff]/60 text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:border-[var(--kr-border-2)]'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>
        </Field>

        <Field label={t('autoDraft')}>
          <div className="flex items-center justify-between gap-4">
            <span className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('autoDraftHint')}</span>
            <button
              role="switch"
              aria-checked={aiAutoDraft}
              onClick={() => setAiAutoDraft(!aiAutoDraft)}
              className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${aiAutoDraft ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${aiAutoDraft ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </button>
          </div>
        </Field>

        <p className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('savedHint')}</p>
      </div>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-3">
      <p className="font-mono text-[11px] font-semibold text-[var(--kr-text-2)] uppercase tracking-wide">{label}</p>
      {children}
    </div>
  )
}
