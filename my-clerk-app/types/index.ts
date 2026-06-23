export type ChatStatus = 'new' | 'processing' | 'resolved' | 'closed' | 'escalated'

export interface CannedResponse {
  id: string
  label: string
  text: string
}

export interface Note {
  id: string
  text: string
  author: string
  createdAt: number
}
export type ChatPriority = 'P1' | 'P2' | 'P3'

export interface ChatMessage {
  role: 'user' | 'manager' | 'system'
  text: string
  aiSuggestion?: string
  aiConfidence?: number
  timestamp: number
}

export interface Chat {
  id: string
  chatId: number
  orgId: string
  senderName: string
  status: ChatStatus
  priority: ChatPriority
  category: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
  slaMinutes: number
}

export interface Stats {
  total: number
  today: number
  byStatus: Partial<Record<ChatStatus, number>>
  byCategory: Record<string, number>
}

export interface BotStatus {
  connected: boolean
  username?: string
  connectedAt?: number
}

export interface KnowledgeBase {
  content: string
}

export interface KnowledgeSearchResult {
  id: string
  content: string
  score: number
}
