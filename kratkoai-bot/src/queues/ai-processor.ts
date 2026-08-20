import type { Container } from "../container";
import type { AiTask } from "../ports";
import { queryKnowledge } from "../services/rag";
import { callAI } from "../services/ai";
import { createLogger } from "../utils/logger";

/**
 * Queue consumer for asynchronous AI processing, so the Telegram webhook can
 * return before inference completes.
 *
 * Delivery is at-least-once on both Cloudflare Queues and Yandex Message
 * Queue, so this must stay idempotent.
 */
export async function processAIMessage(task: AiTask, svc: Container): Promise<void> {
  const { chatId, orgId, userMessage, chatRoomId } = task;
  const logger = createLogger();

  logger.info("Processing queued AI message", { chatId, orgId });

  try {
    let knowledge = "";
    try {
      knowledge = await queryKnowledge(orgId, userMessage, svc.vectors, svc.embeddings);
    } catch (ragError) {
      logger.error("RAG query failed", { error: String(ragError), chatId });
    }

    const aiResult = await callAI(userMessage, knowledge, svc.llm);

    if (svc.chats) {
      await svc.chats.addMessage(chatId, {
        role: "user",
        text: userMessage,
        aiSuggestion: aiResult.reply,
        aiConfidence: aiResult.confidence,
      });
    }

    if (svc.realtime && chatRoomId) {
      try {
        await svc.realtime.broadcast(chatRoomId, {
          type: "ai:response",
          chatId,
          reply: aiResult.reply,
          confidence: aiResult.confidence,
          timestamp: Date.now(),
        });
      } catch (broadcastError) {
        logger.error("Realtime broadcast failed", { error: String(broadcastError), chatId });
      }
    }

    logger.info("Processed queued AI message", { chatId, confidence: aiResult.confidence });
  } catch (error) {
    logger.error("Failed to process queued AI message", { error: String(error), chatId });
    throw error; // triggers queue retry
  }
}
