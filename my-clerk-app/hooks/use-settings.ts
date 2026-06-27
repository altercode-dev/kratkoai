'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@clerk/nextjs'
import { createApi } from '@/lib/api'
import type { OrgSettings } from '@/types'

function useApi() {
  const { getToken } = useAuth()
  return createApi(getToken)
}

// Load org settings from the backend (D1-backed, shared across the team).
export function useSettings() {
  const api = useApi()
  return useQuery({
    queryKey: ['settings'],
    queryFn: () => api.getSettings(),
    staleTime: 60_000,
  })
}

// Save a partial settings patch; the backend merges and returns the full object.
// Optimistic: the cache updates immediately and rolls back if the request fails.
export function useSaveSettings() {
  const api = useApi()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: Partial<OrgSettings>) => api.saveSettings(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ['settings'] })
      const prev = qc.getQueryData<OrgSettings>(['settings'])
      if (prev) qc.setQueryData(['settings'], { ...prev, ...patch })
      return { prev }
    },
    onError: (_err, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(['settings'], ctx.prev)
    },
    onSuccess: (updated) => qc.setQueryData(['settings'], updated),
  })
}
