'use client'

import { useCallback, useEffect, useState } from 'react'

export function usePushNotifications() {
  const isSupported = typeof window !== 'undefined' && 'Notification' in window
  const [permission, setPermission] = useState<NotificationPermission>(
    isSupported ? Notification.permission : 'denied'
  )

  useEffect(() => {
    if (!isSupported) return
    setPermission(Notification.permission)
  }, [isSupported])

  const requestPermission = useCallback(async (): Promise<boolean> => {
    if (!isSupported) return false
    const result = await Notification.requestPermission()
    setPermission(result)
    return result === 'granted'
  }, [isSupported])

  const notify = useCallback((title: string, body?: string) => {
    if (!isSupported || Notification.permission !== 'granted') return
    try {
      new Notification(title, { body, icon: '/favicon.ico' })
    } catch {
      // some browsers block notifications in certain contexts
    }
  }, [isSupported])

  return { isSupported, permission, requestPermission, notify }
}
