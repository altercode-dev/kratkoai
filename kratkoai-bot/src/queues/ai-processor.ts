import { Env } from "../types/env";
import { queryKnowledge } from "../services/rag";
import { callAI } from "../services/ai";
import { D1ChatRepository } from "../adapters/cloudflare/d1-chat-repository";

interface QueueMessage {
  chatId: string;
  orgId: string;
  userMessage: string;
  chatRoomId?: string;
}

/**
 * Queue processor for async AI processing
 * Handles background AI tasks to reduce webhook response time
 */
export async function processAIMessage(
  message: QueueMessage,
  env: Env,
): Promise<void> {
  const { chatId, orgId, userMessage, chatRoomId } = message;

  console.log(`[queue] Processing AI message for chat=${chatId} org=${orgId}`);

  try {
    // 1. Query RAG for context
    let knowledge = "";
    try {
      if (env.VECTORIZE && env.AI) {
        knowledge = await queryKnowledge(orgId, userMessage, env);
      }
    } catch (ragError) {
      console.error("[queue] RAG query failed:", ragError);
    }

    // 2. Call AI with context
    const aiResult = await callAI(userMessage, knowledge, env);

    // 3. Save message to D1
    if (env.DB) {
      const chatDB = new D1ChatRepository(env.DB);
      await chatDB.addMessage(chatId, {
        role: "user",
        text: userMessage,
        aiSuggestion: aiResult.reply,
        aiConfidence: aiResult.confidence,
      });
    }

    // 4. Broadcast via WebSocket (Durable Object)
    if (env.CHAT_ROOM && chatRoomId) {
      try {
        const durableId = env.CHAT_ROOM.idFromName(chatRoomId);
        const stub = env.CHAT_ROOM.get(durableId);
        await stub.fetch(`http://do/broadcast`, {
          method: "POST",
          body: JSON.stringify({
            type: "ai:response",
            chatId,
            reply: aiResult.reply,
            confidence: aiResult.confidence,
            timestamp: Date.now(),
          }),
        });
      } catch (doError) {
        console.error("[queue] WebSocket broadcast failed:", doError);
      }
    }

    console.log(
      `[queue] Processed AI message for chat=${chatId} confidence=${aiResult.confidence}`
    );
  } catch (error) {
    console.error(`[queue] Failed to process AI message for chat=${chatId}:`, error);
    throw error; // Will trigger retry
  }
}
