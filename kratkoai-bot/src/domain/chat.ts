import { Chat, ChatMessage } from "../types/env";

/**
 * Pure functions over a chat. No storage, no ports — these moved out of
 * services/chats.ts when that module's KV blob store was replaced by the
 * chat repository.
 */

/** The most recent message from the customer, or null if there is none. */
export function latestUserMessage(chat: Chat): ChatMessage | null {
  for (let i = chat.messages.length - 1; i >= 0; i--) {
    if (chat.messages[i]?.role === "user") return chat.messages[i];
  }
  return null;
}

/**
 * How long the first manager reply took, in milliseconds, or null when the
 * conversation has no reply yet.
 */
export function responseTimeMs(chat: Chat): number | null {
  let lastUserTimestamp: number | null = null;

  for (const message of chat.messages) {
    if (message.role === "user") {
      lastUserTimestamp = message.timestamp;
      continue;
    }
    if (message.role === "manager" && lastUserTimestamp !== null) {
      return message.timestamp - lastUserTimestamp;
    }
  }
  return null;
}

export interface OwnedChatError {
  error: Response;
}

function jsonError(message: string, status: number): OwnedChatError {
  return {
    error: new Response(JSON.stringify({ error: message }), {
      status,
      headers: { "Content-Type": "application/json" },
    }),
  };
}

/**
 * Resolve a chat id from a request and confirm the caller's organisation owns
 * it. Ownership is enforced by the query itself — the repository scopes on
 * org_id — so a mismatched tenant is indistinguishable from a missing chat,
 * which is what we want it to look like from outside.
 */
export async function loadOwnedChat(
  chats: { getChat(orgId: string, chatId: string): Promise<Chat | null> },
  orgId: string,
  chatIdRaw: string | number,
): Promise<Chat | OwnedChatError> {
  const chatId = typeof chatIdRaw === "number" ? chatIdRaw : Number.parseInt(chatIdRaw, 10);
  if (!Number.isFinite(chatId)) {
    return jsonError("Invalid chatId", 400);
  }

  const chat = await chats.getChat(orgId, String(chatId));
  if (!chat) {
    return jsonError("Not found", 404);
  }
  return chat;
}
