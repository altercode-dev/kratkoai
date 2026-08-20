'use client'

import { useEffect, useRef } from 'react'
import { useStore } from '@/stores/ui'
import { useToastStore } from '@/stores/toast'
import { useSoundAlert } from './use-sound-alert'
import type { Chat } from '@/types'

export function useNewChatAlert(chats: Chat[] | undefined) {
  const prevIdsRef = useRef<Set<string> | null>(null)
  const soundAlert = useStore((s) => s.soundAlert)
  const pushEnabled = useStore((s) => s.pushNotificationsEnabled)
  const setHasUnread = useStore((s) => s.setHasUnread)
  const toast = useToastStore((s) => s.push)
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

      // In-app toast so new leads are noticed even while viewing another chat.
      // P1 surfaces in red ('error') to grab attention; otherwise informational.
      const top = newChats.find((c) => c.priority === 'P1') ?? newChats[0]
      const label = newChats.length === 1
        ? `New ${top.priority} lead from ${top.senderName}`
        : `${newChats.length} new leads · top ${top.priority}`
      toast(label, top.priority === 'P1' ? 'error' : 'info')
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
  }, [chats, soundAlert, pushEnabled, play, setHasUnread, toast])
}
