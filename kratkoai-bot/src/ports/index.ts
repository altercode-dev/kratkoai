/**
 * Infrastructure ports.
 *
 * Everything KratkoAI needs from the outside world is declared here as an
 * interface. `src/adapters/` holds the implementations; nothing under
 * `src/routes/`, `src/services/` or `src/queues/` should import a vendor SDK
 * or touch an `Env` binding directly.
 *
 * The rule that keeps this useful: ports may import from `src/types/`, and
 * nothing else. If a port needs to know about an adapter, the boundary is
 * in the wrong place.
 */

export type { CachePort, CachePutOptions } from "./cache";
export type {
  LlmProvider,
  LlmMessage,
  EmbeddingProvider,
  CompletionRequest,
  CompletionResult,
} from "./llm";
export type {
  VectorStore,
  VectorRecord,
  VectorMatch,
  VectorQueryOptions,
} from "./vector-store";
export type { TaskQueue, AiTask } from "./queue";
export type { RateLimiter, RateLimitResult } from "./rate-limiter";
export type {
  RealtimeBroadcaster,
  RealtimeUpgradeHandler,
  BroadcastEvent,
} from "./realtime";
export type { IdentityProvider } from "./identity";
export type {
  ChatRepository,
  ChatFilters,
  ChatStats,
  NewChat,
  NewMessage,
  KnowledgeRepository,
  KnowledgeRecord,
  BotRepository,
  OrganizationRepository,
  SettingsRepository,
  GdprRepository,
  GdprExportData,
  GdprChatExport,
  GdprMessageExport,
  GdprDeletionSummary,
} from "./repositories";
