'use client'

import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'
import { usePushNotifications } from '@/hooks/use-push-notifications'

const LOCALES = [
  { value: 'en' as const, label: 'English' },
  { value: 'ru' as const, label: 'Русский' },
  { value: 'tr' as const, label: 'Türkçe' },
]

const ACCENT_COLORS = [
  { value: '#00e5ff', label: 'Cyan' },
  { value: '#7b5ea7', label: 'Purple' },
  { value: '#00c48c', label: 'Green' },
  { value: '#ff8c42', label: 'Orange' },
  { value: '#ff4d6a', label: 'Rose' },
]

export default function SettingsPage() {
  const t = useTranslations('settings')
  const {
    autoRefresh, setAutoRefresh,
    compactCards, setCompactCards,
    locale, setLocale,
    accentColor, setAccentColor,
    soundAlert, setSoundAlert,
    pushNotificationsEnabled, setPushNotificationsEnabled,
  } = useStore()
  const { isSupported: pushSupported, permission, requestPermission } = usePushNotifications()

  async function handlePushToggle(enabled: boolean) {
    if (enabled) {
      const granted = await requestPermission()
      if (granted) setPushNotificationsEnabled(true)
    } else {
      setPushNotificationsEnabled(false)
    }
  }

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
                      ? 'text-[var(--kr-accent,#00e5ff)] bg-[var(--kr-accent,#00e5ff)]/10 border-[var(--kr-accent,#00e5ff)]/30'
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

        {/* Accent color */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">{t('accent')}</p>
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[var(--kr-text)] block">{t('accent')}</span>
              <span className="font-mono text-[10px] text-[var(--kr-text-3)]">{t('accentHint')}</span>
            </div>
            <div className="flex items-center gap-2">
              {ACCENT_COLORS.map((c) => (
                <button
                  key={c.value}
                  onClick={() => setAccentColor(c.value)}
                  title={c.label}
                  aria-label={`Set accent color to ${c.label}`}
                  style={{ background: c.value }}
                  className={`w-6 h-6 rounded-full transition-transform shrink-0 ${
                    accentColor === c.value
                      ? 'scale-125 ring-2 ring-offset-2 ring-offset-[var(--kr-surface)]'
                      : 'hover:scale-110'
                  }`}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  {...(accentColor === c.value ? { style: { background: c.value, ['--tw-ring-color' as any]: c.value } } : { style: { background: c.value } })}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">{t('notifications')}</p>
          <Toggle
            label={t('soundAlert')}
            description={t('soundAlertHint')}
            value={soundAlert}
            onChange={setSoundAlert}
          />
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[var(--kr-text)] block">{t('pushNotifications')}</span>
              <span className="font-mono text-[10px] text-[var(--kr-text-3)]">
                {!pushSupported
                  ? t('pushNotSupported')
                  : permission === 'denied'
                    ? t('pushDenied')
                    : t('pushNotificationsHint')}
              </span>
            </div>
            {pushSupported && permission !== 'denied' && (
              <button
                role="switch"
                aria-checked={pushNotificationsEnabled && permission === 'granted'}
                onClick={() => handlePushToggle(!(pushNotificationsEnabled && permission === 'granted'))}
                className={`w-10 h-5 rounded-full transition-colors relative shrink-0 ${
                  pushNotificationsEnabled && permission === 'granted'
                    ? 'bg-[#00e5ff]'
                    : 'bg-[var(--kr-border-2)]'
                }`}
              >
                <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                  pushNotificationsEnabled && permission === 'granted' ? 'translate-x-5' : 'translate-x-0.5'
                }`} />
              </button>
            )}
          </div>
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
