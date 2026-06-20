export type TicketStatus = "new" | "processing" | "resolved" | "closed" | "escalated";
export type TicketPriority = "P1" | "P2" | "P3";

export interface ChatMessage {
  role: "user" | "manager";
  text: string;
  aiSuggestion?: string;
  aiConfidence?: number;
  timestamp: number;
}

export interface Chat {
  id: string;
  chatId: number;
  orgId: string;
  senderName: string;
  senderUsername: string;
  status: TicketStatus;
  priority: TicketPriority;
  category: string;
  messages: ChatMessage[];
  createdAt: number;
  updatedAt: number;
  slaMinutes: number;
}

export interface Stats {
  today: number;
  week: number;
  month: number;
  total: number;
  byStatus: Record<TicketStatus, number>;
  byCategory: Record<string, number>;
  byPriority: Record<TicketPriority, number>;
  slaRisk: Array<{ id: string; minutesLeft: number; priority: TicketPriority }>;
  avgResponseTimeMinutes: number;
  avgResponseTimeLabel: string;
}

export interface BotStatus {
  connected: boolean;
  bot?: { id: number; username: string };
  orgId?: string;
}

export interface ApiError {
  error: string;
}
