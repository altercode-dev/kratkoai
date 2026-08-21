'use client'

import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth/hooks'
import { createApi } from '@/lib/api'
import { useStore } from '@/stores/ui'

export function useStreamPoll() {
  const { getToken } = useAuth()
  const qc = useQueryClient()
  const { setHasUnread, autoRefresh } = useStore()
  const lastUpdateRef = useRef<number | undefined>(undefined)

  const { data } = useQuery({
    queryKey: ['stream-poll'],
    queryFn: () => createApi(getToken).pollStream(),
    enabled: autoRefresh,
    refetchInterval: autoRefresh ? 5_000 : false,
    staleTime: 0,
  })

  useEffect(() => {
    if (!data) return
    const prev = lastUpdateRef.current
    const next = data.lastUpdate
    if (prev !== undefined && next > prev) {
      qc.invalidateQueries({ queryKey: ['chats'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setHasUnread(true)
    }
    lastUpdateRef.current = next
  }, [data, qc, setHasUnread])
}
