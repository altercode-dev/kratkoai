export interface Env {
  TELEGRAM_TOKEN: string;
  OPENROUTER_API_KEY: string;
  MESSAGES_DB: KVNamespace;
  AI: Ai;
  DB: D1Database;
  VECTORIZE?: VectorizeIndex;
  CHAT_ROOM: DurableObjectNamespace;
  CLERK_ISSUER: string;
  CLERK_JWKS_URL: string;
  WORKER_URL?: string;
  PUBLIC_WEBHOOK_URL?: string;
  RATE_LIMITER?: RateLimit;
  AI_QUEUE?: Queue;
  ENVIRONMENT?: string;
  ENCRYPTION_KEY?: string;
  WEBHOOK_SECRET?: string;
}

export type TicketStatus = "new" | "processing" | "resolved" | "closed" | "escalated";
export type TicketPriority = "P1" | "P2" | "P3";

export const TICKET_STATUSES: readonly TicketStatus[] = [
  "new", "processing", "resolved", "closed", "escalated",
] as const;

export const TICKET_PRIORITIES: readonly TicketPriority[] = [
  "P1", "P2", "P3",
] as const;

export function isTicketStatus(v: unknown): v is TicketStatus {
  return typeof v === "string" && (TICKET_STATUSES as readonly string[]).includes(v);
}

export function isTicketPriority(v: unknown): v is TicketPriority {
  return typeof v === "string" && (TICKET_PRIORITIES as readonly string[]).includes(v);
}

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
  version?: number;
}

export interface AuthContext {
  readonly userId: string;
  readonly orgId: string;
}

export interface AIResult {
  reply: string;
  category: string;
  priority: TicketPriority;
  confidence: number;
}
