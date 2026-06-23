'use client'

import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth, useUser } from '@clerk/nextjs'
import { useStore } from '@/stores/ui'

const WS_BASE = process.env.NEXT_PUBLIC_API_BASE_URL!.replace(/^http/, 'ws')
const MAX_BACKOFF_MS = 30_000

export function useWebSocket() {
  const { getToken } = useAuth()
  const { user } = useUser()
  const qc = useQueryClient()
  const { setHasUnread, autoRefresh, setWsConnected } = useStore()
  const wsRef = useRef<WebSocket | null>(null)
  const backoffRef = useRef(1_000)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (!autoRefresh || !user?.id) return

    let cancelled = false

    async function connect() {
      if (cancelled) return

      const token = await getToken()
      if (!token || cancelled) return

      const url = `${WS_BASE}/api/ws/${user!.id}?token=${encodeURIComponent(token)}`
      const ws = new WebSocket(url)
      wsRef.current = ws

      ws.onopen = () => {
        if (cancelled) { ws.close(); return }
        setWsConnected(true)
        backoffRef.current = 1_000
      }

      ws.onmessage = () => {
        qc.invalidateQueries({ queryKey: ['chats'] })
        qc.invalidateQueries({ queryKey: ['stats'] })
        setHasUnread(true)
      }

      ws.onerror = () => ws.close()

      ws.onclose = () => {
        if (cancelled) return
        setWsConnected(false)
        timerRef.current = setTimeout(() => {
          backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF_MS)
          connect()
        }, backoffRef.current)
      }
    }

    connect()

    return () => {
      cancelled = true
      if (timerRef.current) clearTimeout(timerRef.current)
      wsRef.current?.close()
      wsRef.current = null
      setWsConnected(false)
    }
  }, [autoRefresh, user?.id, getToken, qc, setHasUnread, setWsConnected])
}
