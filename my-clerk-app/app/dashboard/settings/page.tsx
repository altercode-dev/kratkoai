'use client'

import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'

const LOCALES = [
  { value: 'en' as const, label: 'English' },
  { value: 'ru' as const, label: 'Русский' },
  { value: 'tr' as const, label: 'Türkçe' },
]

export default function SettingsPage() {
  const t = useTranslations('settings')
  const { autoRefresh, setAutoRefresh, compactCards, setCompactCards, locale, setLocale } = useStore()

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">{t('general')}</h1>
      <div className="max-w-xl space-y-5">

        {/* Language */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">{t('language')}</p>
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[var(--kr-text)] block">{t('language')}</span>
              <span className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('languageHint')}</span>
            </div>
            <div className="flex gap-1">
              {LOCALES.map((loc) => (
                <button
                  key={loc.value}
                  onClick={() => setLocale(loc.value)}
                  className={`font-mono text-[10px] px-2.5 py-1 rounded-md border transition-colors ${
                    locale === loc.value
                      ? 'text-[#00e5ff] bg-[#00e5ff]/10 border-[#00e5ff]/30'
                      : 'text-[var(--kr-text-3)] border-[var(--kr-border)] hover:text-[var(--kr-text)] hover:border-[var(--kr-border-2)]'
                  }`}
                >
                  {loc.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Display */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">{t('display')}</p>
          <Toggle
            label={t('autoRefresh')}
            description={t('autoRefreshHint')}
            value={autoRefresh}
            onChange={setAutoRefresh}
          />
          <Toggle
            label={t('compactCards')}
            description={t('compactCardsHint')}
            value={compactCards}
            onChange={setCompactCards}
          />
        </div>

        <p className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('savedHint')}</p>
      </div>
    </div>
  )
}

function Toggle({
  label,
  description,
  value,
  onChange,
}: {
  label: string
  description: string
  value: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <span className="font-mono text-xs text-[var(--kr-text)] block">{label}</span>
        <span className="font-mono text-[10px] text-[var(--kr-text-3)]">{description}</span>
      </div>
      <button
        role="switch"
        aria-checked={value}
        onClick={() => onChange(!value)}
        className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${value ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
      >
        <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${value ? 'translate-x-5' : 'translate-x-0.5'}`} />
      </button>
    </div>
  )
}
