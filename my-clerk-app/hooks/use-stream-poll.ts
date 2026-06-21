'use client'

import { useEffect, useRef } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import { createApi } from '@/lib/api'
import { useStore } from '@/stores/ui'

export function useStreamPoll() {
  const { getToken } = useAuth()
  const qc = useQueryClient()
  const { setHasUnread, autoRefresh } = useStore()
  const lastUpdateRef = useRef<number | undefined>(undefined)

  const { data } = useQuery({
    queryKey: ['stream-poll'],
    queryFn: () => createApi(getToken).pollStream(lastUpdateRef.current),
    enabled: autoRefresh,
    refetchInterval: autoRefresh ? 5_000 : false,
    staleTime: 0,
  })

  useEffect(() => {
    if (!data) return
    if (data.updated) {
      qc.invalidateQueries({ queryKey: ['chats'] })
      qc.invalidateQueries({ queryKey: ['stats'] })
      setHasUnread(true)
    }
    lastUpdateRef.current = data.lastUpdate
  }, [data, qc, setHasUnread])
}
