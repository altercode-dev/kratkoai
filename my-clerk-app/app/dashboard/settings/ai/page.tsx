'use client'

import { useState } from 'react'

const TONES = ['Friendly & Professional', 'Formal', 'Concise', 'Empathetic']
const LANGUAGES = ['Russian (RU)', 'English (EN)', 'Auto-detect']

export default function AISettingsPage() {
  const [tone, setTone] = useState('Friendly & Professional')
  const [language, setLanguage] = useState('Russian (RU)')
  const [threshold, setThreshold] = useState(70)
  const [autoDraft, setAutoDraft] = useState(true)
  const [saved, setSaved] = useState(false)

  function handleSave() {
    setSaved(true)
    setTimeout(() => setSaved(false), 2500)
  }

  return (
    <div className="p-8">
      <h1 className="font-mono text-sm font-bold text-[var(--kr-text)] mb-6 uppercase tracking-widest">AI Settings</h1>
      <div className="max-w-xl space-y-5">
        <Field label="Response Tone">
          <div className="flex gap-2 flex-wrap">
            {TONES.map((t) => (
              <button
                key={t}
                onClick={() => setTone(t)}
                className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
                  tone === t
                    ? 'border-[#00e5ff]/60 text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:border-[var(--kr-border-2)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </Field>

        <Field label="Default Language">
          <div className="flex gap-2 flex-wrap">
            {LANGUAGES.map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`font-mono text-[10px] px-3 py-1.5 rounded-md border transition-colors ${
                  language === l
                    ? 'border-[#00e5ff]/60 text-[#00e5ff] bg-[#00e5ff]/10'
                    : 'border-[var(--kr-border)] text-[var(--kr-text-3)] hover:border-[var(--kr-border-2)]'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </Field>

        <Field label={`Confidence Threshold: ${threshold}%`}>
          <input
            type="range"
            min={0}
            max={100}
            value={threshold}
            onChange={(e) => setThreshold(Number(e.target.value))}
            className="w-full accent-[#00e5ff]"
          />
          <div className="flex justify-between font-mono text-[9px] text-[var(--kr-text-3)] mt-1">
            <span>0%</span><span>100%</span>
          </div>
        </Field>

        <Field label="Auto-Draft Replies">
          <button
            role="switch"
            aria-checked={autoDraft}
            onClick={() => setAutoDraft((v) => !v)}
            className={`w-10 h-5 rounded-full transition-colors relative ${autoDraft ? 'bg-[#00e5ff]' : 'bg-[var(--kr-border-2)]'}`}
          >
            <span className={`absolute top-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${autoDraft ? 'translate-x-5' : 'translate-x-0.5'}`} />
          </button>
        </Field>

        <button
          onClick={handleSave}
          className="font-mono text-[10px] uppercase tracking-wider px-5 py-2 rounded-lg bg-[#00e5ff]/10 text-[#00e5ff] border border-[#00e5ff]/30 hover:bg-[#00e5ff]/20 transition-colors"
        >
          {saved ? 'Saved ✓' : 'Save Settings'}
        </button>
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
