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
  bot?: {
    id?: number
    username?: string
    first_name?: string
  }
  orgId?: string
}

export interface KnowledgeBase {
  content: string
}

// Org-level settings persisted server-side in D1 via /api/settings.
// Mirrors the backend DEFAULT_SETTINGS contract.
export interface OrgSettings {
  theme: 'dark' | 'light'
  language: 'en' | 'ru' | 'tr'
  notifications_enabled: boolean
  auto_assign: boolean
  ai_auto_reply: boolean
  ai_confidence_threshold: number
  sla_p1_minutes: number
  sla_p2_minutes: number
  sla_p3_minutes: number
}
