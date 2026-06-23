import type { Chat, Stats, BotStatus, KnowledgeBase, KnowledgeSearchResult } from '@/types'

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
      return request<{ chats: Chat[] } | Chat[]>(`/api/history${qs ? `?${qs}` : ''}`, getToken)
        .then((r) => (Array.isArray(r) ? r : r.chats))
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

    pollStream: () =>
      request<{ lastUpdate: number }>('/api/stream', getToken),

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

    searchKnowledge: (query: string) =>
      request<{ results: KnowledgeSearchResult[] }>(`/api/knowledge?q=${encodeURIComponent(query)}`, getToken),

    streamSuggest: async function* (chatId: string): AsyncGenerator<string> {
      const token = await getToken()
      const res = await fetch(`${BASE}/api/chat/${chatId}/suggest`, {
        headers: {
          Accept: 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      })
      if (!res.ok || !res.body) throw new Error(`${res.status}`)
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = line.slice(6).trim()
          if (payload === '[DONE]') return
          try {
            const parsed = JSON.parse(payload) as { token?: string; done?: boolean }
            if (parsed.token) yield parsed.token
            if (parsed.done) return
          } catch {
            if (payload) yield payload
          }
        }
      }
    },
  }
}
