'use client'

import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'

const TONES = ['Friendly & Professional', 'Formal', 'Concise', 'Empathetic']
const LANGUAGES = ['Russian (RU)', 'English (EN)', 'Auto-detect']

export default function AISettingsPage() {
  const t = useTranslations('ai')
  const { aiTone, setAiTone, aiLanguage, setAiLanguage, aiThreshold, setAiThreshold, aiAutoDraft, setAiAutoDraft } = useStore()

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">{t('title')}</h1>
      <div className="max-w-xl space-y-5">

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

        <Field label={`${t('threshold')}: ${aiThreshold}%`}>
          <input
            type="range"
            min={0}
            max={100}
            value={aiThreshold}
            onChange={(e) => setAiThreshold(Number(e.target.value))}
            className="w-full accent-[#00e5ff]"
          />
          <div className="flex justify-between font-mono text-[9px] text-[var(--kr-text-3)] mt-1">
            <span>0%</span><span>100%</span>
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
