import type { Chat, Stats, BotStatus, KnowledgeBase, Settings } from '@/types'

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL!

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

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
  if (!res.ok) {
    // Backend returns { error: "..." } — surface that message instead of a generic status.
    let message = `API ${res.status}: ${res.statusText}`
    try {
      const body = await res.json()
      if (body && typeof body.error === 'string' && body.error) message = body.error
    } catch { /* non-JSON error body — keep the status message */ }
    throw new ApiError(res.status, message)
  }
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
      request<{ ok: boolean }>(`/api/${chatId}/status`, getToken, {
        method: 'POST',
        body: JSON.stringify({ status }),
      }),

    regenerate: (chatId: string) =>
      request<{ ok: boolean; chat?: Chat }>(`/api/${chatId}/regenerate`, getToken, {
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
        body: JSON.stringify({ botToken: token, webhookUrl }),
      }),

    disconnectBot: () =>
      request<{ ok: boolean }>('/api/bot/disconnect', getToken, { method: 'POST' }),

    // Settings (F-1)
    getSettings: () => request<Settings>('/api/settings', getToken),

    saveSettings: (settings: Partial<Settings>) =>
      request<Settings>('/api/settings', getToken, {
        method: 'POST',
        body: JSON.stringify(settings),
      }),

    // GDPR
    exportData: () => request<unknown>('/api/gdpr/export', getToken),

    deleteData: () =>
      request<{ ok: boolean }>('/api/gdpr/delete', getToken, { method: 'POST' }),

    // POST /api/stream/ai — streams AI reply tokens for a given user message.
    // Events: { type:"token", content:"..." } and { type:"done", confidence:N, grounded:bool }
    streamSuggest: async function* (message: string): AsyncGenerator<string, number, unknown> {
      const token = await getToken()
      const res = await fetch(`${BASE}/api/stream/ai`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'text/event-stream',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ message }),
      })
      if (!res.ok || !res.body) throw new Error(`${res.status}`)
      const reader = res.body.getReader()
      const dec = new TextDecoder()
      let buf = ''
      let confidence = 0
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buf += dec.decode(value, { stream: true })
        const lines = buf.split('\n')
        buf = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          const payload = line.slice(6).trim()
          try {
            const parsed = JSON.parse(payload) as { type: string; content?: string; confidence?: number }
            if (parsed.type === 'token' && parsed.content) yield parsed.content
            if (parsed.type === 'done') { confidence = parsed.confidence ?? 0; return confidence }
          } catch { /* skip malformed chunk */ }
        }
      }
      return confidence
    },
  }
}
