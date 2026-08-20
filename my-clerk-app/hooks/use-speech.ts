'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useStore } from '@/stores/ui'

const LANG_MAP: Record<string, string> = { en: 'en-US', ru: 'ru-RU', tr: 'tr-TR' }

export function useSpeech(onTranscript: (text: string) => void) {
  const [isRecording, setIsRecording] = useState(false)
  const recRef = useRef<{ stop: () => void; abort: () => void } | null>(null)
  const cbRef = useRef(onTranscript)
  cbRef.current = onTranscript
  const locale = useStore((s) => s.locale)

  const isSupported =
    typeof window !== 'undefined' &&
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    !!((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition)

  const start = useCallback(
    (baseDraft: string, langOverride?: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const SpeechRec = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition
      if (!SpeechRec) return
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition: any = new SpeechRec()
      recognition.continuous = true
      recognition.interimResults = true
      // Prefer the lead's language (passed in) so we record the right language;
      // fall back to the app locale, then English.
      recognition.lang = langOverride ?? LANG_MAP[locale] ?? 'en-US'

      let final = ''
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (e: any) => {
        let interim = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) final += e.results[i][0].transcript
          else interim = e.results[i][0].transcript
        }
        const sep = baseDraft && (final || interim) ? ' ' : ''
        cbRef.current(baseDraft + sep + final + interim)
      }

      recognition.onend = () => { recRef.current = null; setIsRecording(false) }
      recognition.onerror = () => { recRef.current = null; setIsRecording(false) }

      recRef.current = recognition
      recognition.start()
      setIsRecording(true)
    },
    [locale]
  )

  const stop = useCallback(() => {
    recRef.current?.stop()
    recRef.current = null
    setIsRecording(false)
  }, [])

  useEffect(() => () => { recRef.current?.abort() }, [])

  return { isRecording, isSupported, start, stop }
}
