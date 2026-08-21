import { createApp } from "./app";
import { createContainer } from "./container";
import { ChatRoom } from "./durable/chat-room";
import { processAIMessage } from "./queues/ai-processor";
import { createLogger } from "./utils/logger";
import { runRetention } from "./services/retention";
import type { Env } from "./types/env";
import type { AiTask } from "./ports";

export type { Env };

/**
 * Cloudflare Workers entry point.
 *
 * The Node runtime has its own entry in src/runtime/. Keeping the two apart
 * means a Node build never pulls in the Cloudflare adapters, and this file
 * never pulls in the PostgreSQL or Redis drivers, which cannot load in
 * workerd.
 */
const app = createApp({
  resolveServices: (c) => createContainer(c.env),
});

export default {
  fetch: app.fetch,

  async queue(batch: MessageBatch, env: Env): Promise<void> {
    const logger = createLogger();
    const services = createContainer(env);

    for (const message of batch.messages) {
      try {
        await processAIMessage(message.body as AiTask, services);
      } catch (error) {
        logger.error("Failed to process queue message", {
          error: String(error),
          messageId: message.id,
        });
        throw error;
      }
    }
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(runRetention(createContainer(env)));
  },
};

export { ChatRoom };
