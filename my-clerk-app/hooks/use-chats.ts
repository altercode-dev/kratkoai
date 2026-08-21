'use client'

import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '@/lib/auth/hooks'
import { createApi } from '@/lib/api'
import { useStore } from '@/stores/ui'
import type { ChatStatus } from '@/types'

function useApi() {
  const { getToken } = useAuth()
  return createApi(getToken)
}

export function useChats(filter: 'all' | ChatStatus = 'all') {
  const api = useApi()
  const autoRefresh = useStore((s) => s.autoRefresh)
  return useQuery({
    queryKey: ['chats', filter],
    queryFn: () => api.getChats(filter !== 'all' ? { status: filter } : undefined),
    refetchInterval: autoRefresh ? 30_000 : false,
    staleTime: 10_000,
  })
}

export function useSendReply() {
  const api = useApi()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ chatId, text }: { chatId: string | number; text: string }) =>
      api.sendReply(chatId, text),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chats'] }),
  })
}

export function useUpdateStatus() {
  const api = useApi()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ chatId, status }: { chatId: string; status: string }) =>
      api.updateStatus(chatId, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['chats'] }),
  })
}
