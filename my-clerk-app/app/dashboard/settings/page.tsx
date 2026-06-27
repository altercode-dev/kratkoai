'use client'

import { useState } from 'react'
import { useTranslations } from 'next-intl'
import { useStore } from '@/stores/ui'
import { usePushNotifications } from '@/hooks/use-push-notifications'
import { useSettings, useSaveSettings } from '@/hooks/use-settings'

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

  // Server-backed org settings (persisted to D1, shared across the team)
  const { data: settings, isLoading } = useSettings()
  const save = useSaveSettings()

  // Local draft for SLA number inputs — commit to server on blur
  const [slaDraft, setSlaDraft] = useState<{ p1?: number; p2?: number; p3?: number }>({})
  const sla1 = slaDraft.p1 ?? settings?.sla_p1_minutes ?? 30
  const sla2 = slaDraft.p2 ?? settings?.sla_p2_minutes ?? 60
  const sla3 = slaDraft.p3 ?? settings?.sla_p3_minutes ?? 1440

  const notificationsEnabled = settings?.notifications_enabled ?? true
  const autoAssign = settings?.auto_assign ?? false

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
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  style={{ background: c.value, ...(accentColor === c.value ? { ['--tw-ring-color' as any]: c.value } : {}) }}
                  className={`w-6 h-6 rounded-full transition-transform shrink-0 ${
                    accentColor === c.value
                      ? 'scale-125 ring-2 ring-offset-2 ring-offset-[var(--kr-surface)]'
                      : 'hover:scale-110'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">{t('notifications')}</p>
          {/* Server-backed master toggle */}
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[var(--kr-text)] block">Enable notifications</span>
              <span className="font-mono text-[10px] text-[var(--kr-text-3)]">Receive alerts for new leads and status changes.</span>
            </div>
            <button
              role="switch"
              aria-checked={notificationsEnabled}
              disabled={isLoading || save.isPending}
              onClick={() => save.mutate({ notifications_enabled: !notificationsEnabled })}
              className={`w-10 h-5 rounded-full transition-colors relative shrink-0 disabled:opacity-50 ${notificationsEnabled ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${notificationsEnabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </button>
          </div>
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

        {/* Assignment (server-backed) */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">Assignment</p>
          <div className="flex items-center justify-between gap-4">
            <div>
              <span className="font-mono text-xs text-[var(--kr-text)] block">Auto-assign leads</span>
              <span className="font-mono text-[10px] text-[var(--kr-text-3)]">Automatically assign incoming leads to available agents.</span>
            </div>
            <button
              role="switch"
              aria-checked={autoAssign}
              disabled={isLoading || save.isPending}
              onClick={() => save.mutate({ auto_assign: !autoAssign })}
              className={`w-10 h-5 rounded-full transition-colors relative shrink-0 disabled:opacity-50 ${autoAssign ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
            >
              <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${autoAssign ? 'translate-x-5' : 'translate-x-0.5'}`} />
            </button>
          </div>
        </div>

        {/* SLA Targets (server-backed) */}
        <div className="bg-[var(--kr-surface)] border border-[var(--kr-border)] rounded-xl p-5 space-y-4">
          <p className="font-mono text-[10px] uppercase tracking-wide text-[var(--kr-text-3)]">SLA Targets</p>
          <p className="font-mono text-[10px] text-[var(--kr-text-3)]">Response time targets in minutes before escalation.</p>
          <SlaInput
            label="P1 — Critical"
            value={sla1}
            disabled={isLoading}
            onChange={(v) => setSlaDraft((d) => ({ ...d, p1: v }))}
            onBlur={() => {
              save.mutate({ sla_p1_minutes: sla1 })
              setSlaDraft((d) => ({ ...d, p1: undefined }))
            }}
          />
          <SlaInput
            label="P2 — High"
            value={sla2}
            disabled={isLoading}
            onChange={(v) => setSlaDraft((d) => ({ ...d, p2: v }))}
            onBlur={() => {
              save.mutate({ sla_p2_minutes: sla2 })
              setSlaDraft((d) => ({ ...d, p2: undefined }))
            }}
          />
          <SlaInput
            label="P3 — Normal"
            value={sla3}
            disabled={isLoading}
            onChange={(v) => setSlaDraft((d) => ({ ...d, p3: v }))}
            onBlur={() => {
              save.mutate({ sla_p3_minutes: sla3 })
              setSlaDraft((d) => ({ ...d, p3: undefined }))
            }}
          />
          <p className="font-mono text-[9px] text-[var(--kr-text-3)]">
            {save.isPending ? 'Saving…' : save.isError ? 'Save failed' : 'Saved to workspace'}
          </p>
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

function SlaInput({
  label,
  value,
  disabled,
  onChange,
  onBlur,
}: {
  label: string
  value: number
  disabled: boolean
  onChange: (v: number) => void
  onBlur: () => void
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="font-mono text-xs text-[var(--kr-text)]">{label}</span>
      <div className="flex items-center gap-2">
        <input
          type="number"
          min={1}
          value={value}
          disabled={disabled}
          aria-label={`${label} in minutes`}
          onChange={(e) => onChange(Number(e.target.value))}
          onBlur={onBlur}
          className="w-20 bg-[var(--kr-bg)] border border-[var(--kr-border)] rounded-md px-2 py-1 font-mono text-xs text-[var(--kr-text)] text-right disabled:opacity-50 focus:outline-none focus:border-[#00e5ff]/50"
        />
        <span className="font-mono text-[10px] text-[var(--kr-text-3)]">min</span>
      </div>
    </div>
  )
}
