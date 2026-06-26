'use client'

import { useEffect, useRef } from 'react'
import { useStore } from '@/stores/ui'
import { useSoundAlert } from './use-sound-alert'
import type { Chat } from '@/types'

export function useNewChatAlert(chats: Chat[] | undefined) {
  const prevIdsRef = useRef<Set<string> | null>(null)
  const soundAlert = useStore((s) => s.soundAlert)
  const pushEnabled = useStore((s) => s.pushNotificationsEnabled)
  const setHasUnread = useStore((s) => s.setHasUnread)
  const { play } = useSoundAlert()

  useEffect(() => {
    if (!chats) return

    const currentIds = new Set(chats.map((c) => c.id))

    if (prevIdsRef.current === null) {
      prevIdsRef.current = currentIds
      return
    }

    const newChats = chats.filter((c) => !prevIdsRef.current!.has(c.id))

    if (newChats.length > 0) {
      setHasUnread(true)
      if (soundAlert) play()
      if (pushEnabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        newChats.forEach((c) => {
          try {
            new Notification(`New chat from ${c.senderName}`, {
              body: c.messages.at(-1)?.text?.slice(0, 80) ?? '',
              icon: '/favicon.ico',
            })
          } catch { /* blocked */ }
        })
      }
    }

    prevIdsRef.current = currentIds
  }, [chats, soundAlert, pushEnabled, play, setHasUnread])
}
