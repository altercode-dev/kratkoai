'use client'

import { useQuery } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import { createApi } from '@/lib/api'

export function useStats() {
  const { getToken } = useAuth()
  const api = createApi(getToken)
  return useQuery({
    queryKey: ['stats'],
    queryFn: () => api.getStats(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  })
}
