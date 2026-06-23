import { app } from "./app";
import { ChatRoom } from "./durable/chat-room";
import { processAIMessage } from "./queues/ai-processor";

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
}

export default {
  fetch: app.fetch,
  async queue(batch: MessageBatch, env: Env): Promise<void> {
    for (const message of batch.messages) {
      try {
        await processAIMessage(message.body as any, env);
      } catch (error) {
        console.error("[queue] Failed to process message:", error);
        throw error;
      }
    }
  },
};

export { ChatRoom };
