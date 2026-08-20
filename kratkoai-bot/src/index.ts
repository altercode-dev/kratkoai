import { app } from "./app";
import { ChatRoom } from "./durable/chat-room";
import { processAIMessage } from "./queues/ai-processor";
import { createContainer } from "./container";
import { createLogger } from "./utils/logger";
import { runRetention } from "./services/retention";
import type { Env } from "./types/env";
import type { AiTask } from "./ports";

export type { Env };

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
