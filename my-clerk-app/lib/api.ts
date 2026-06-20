import type { Chat, Stats, BotStatus, KnowledgeBase } from '@/types'

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL!

async function request<T>(
  path: string,
  getToken: () => Promise<string | null>,
  options?: RequestInit
): Promise<T> {
  const token = await getToken()
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options?.headers,
    },
  })
  if (!res.ok) throw new Error(`API ${res.status}: ${res.statusText}`)
  return res.json()
}

export function createApi(getToken: () => Promise<string | null>) {
  return {
    getChats: (filters?: { status?: string; chatId?: number }) => {
      const params = new URLSearchParams()
      if (filters?.status) params.set('status', filters.status)
      if (filters?.chatId) params.set('chatId', String(filters.chatId))
      const qs = params.toString()
      return request<Chat[]>(`/api/history${qs ? `?${qs}` : ''}`, getToken)
    },

    sendReply: (chatId: string | number, text: string) =>
      request<{ ok: boolean; chat?: Chat }>('/api/send', getToken, {
        method: 'POST',
        body: JSON.stringify({ chatId: Number(chatId), text }),
      }),

    updateStatus: (chatId: string, status: string) =>
      request<{ ok: boolean }>(`/api/chat/${chatId}/status`, getToken, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),

    regenerate: (chatId: string) =>
      request<{ ok: boolean; chat?: Chat }>(`/api/chat/${chatId}/regenerate`, getToken, {
        method: 'POST',
      }),

    getStats: () => request<Stats>('/api/stats', getToken),

    pollStream: (lastUpdate?: number) => {
      const qs = lastUpdate ? `?lastUpdate=${lastUpdate}` : ''
      return request<{ updated: boolean; lastUpdate: number }>(`/api/stream${qs}`, getToken)
    },

    getKnowledge: () => request<KnowledgeBase>('/api/knowledge', getToken),

    saveKnowledge: (content: string) =>
      request<{ ok: boolean }>('/api/knowledge', getToken, {
        method: 'POST',
        body: JSON.stringify({ content }),
      }),

    getBotStatus: () => request<BotStatus>('/api/bot/status', getToken),

    connectBot: (token: string, webhookUrl?: string) =>
      request<{ ok: boolean }>('/api/bot/connect', getToken, {
        method: 'POST',
        body: JSON.stringify({ token, webhookUrl }),
      }),

    disconnectBot: () =>
      request<{ ok: boolean }>('/api/bot/disconnect', getToken, { method: 'POST' }),
  }
}
