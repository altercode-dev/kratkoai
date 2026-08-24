import { Env } from "../types/env";

export interface TelegramApiResponse<T> {
  ok: boolean;
  description?: string;
  result?: T;
}

export interface TelegramBotInfo {
  id: number;
  is_bot: boolean;
  first_name: string;
  username?: string;
}

export interface TelegramFrom {
  first_name?: string;
  last_name?: string;
  username?: string;
}

export interface TelegramMessage {
  chat?: { id?: number };
  from?: TelegramFrom;
  text?: string;
  caption?: string;
}

export interface TelegramUpdate {
  /**
   * Telegram's own update identifier. Stable across redeliveries of the same
   * update, which makes it the only sound idempotency key for the webhook.
   */
  update_id?: number;
  message?: TelegramMessage;
  edited_message?: TelegramMessage;
  channel_post?: TelegramMessage;
  callback_query?: { message?: TelegramMessage };
}

export interface NormalizedUpdate {
  chatId: number;
  text: string;
  from: TelegramFrom;
  kind: "message" | "edited_message" | "channel_post";
}

export function normalizeUpdate(update: TelegramUpdate): NormalizedUpdate | { skip: string } {
  if (update.callback_query) {
    return { skip: `callback_query (chat=${update.callback_query.message?.chat?.id ?? "?"})` };
  }

  let kind: NormalizedUpdate["kind"] | null = null;
  let msg: TelegramMessage | undefined;
  if (update.message) { msg = update.message; kind = "message"; }
  else if (update.edited_message) { msg = update.edited_message; kind = "edited_message"; }
  else if (update.channel_post) { msg = update.channel_post; kind = "channel_post"; }

  if (!msg || !kind) return { skip: "no_supported_payload" };
  const chatId = msg.chat?.id;
  if (typeof chatId !== "number" || !Number.isFinite(chatId)) return { skip: "no_chat_id" };

  const text = (typeof msg.text === "string" && msg.text.length > 0)
    ? msg.text
    : (typeof msg.caption === "string" && msg.caption.length > 0 ? msg.caption : "");
  if (!text) return { skip: `non_text (kind=${kind})` };

  return { chatId, text, from: msg.from ?? {}, kind };
}

export async function sendMessage(
  botToken: string,
  chatId: number,
  text: string,
): Promise<TelegramApiResponse<unknown>> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ chat_id: chatId, text }),
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as TelegramApiResponse<unknown>;
}

export async function getBotInfo(
  botToken: string,
): Promise<TelegramApiResponse<TelegramBotInfo>> {
  const res = await fetch(`https://api.telegram.org/bot${botToken}/getMe`, {
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as TelegramApiResponse<TelegramBotInfo>;
}

export async function setWebhook(
  botToken: string,
  url: string,
  secretToken?: string,
): Promise<TelegramApiResponse<unknown>> {
  const body: Record<string, unknown> = {
    url,
    drop_pending_updates: false,
    allowed_updates: ["message", "edited_message", "channel_post", "callback_query"],
  };
  if (secretToken) {
    body.secret_token = secretToken;
  }
  const res = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as TelegramApiResponse<unknown>;
}

export async function deleteWebhook(botToken: string): Promise<void> {
  try {
    await fetch(`https://api.telegram.org/bot${botToken}/deleteWebhook`, {
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    console.error("[telegram] deleteWebhook failed:", error);
  }
}

/**
 * Telegram Bot API 10.1: Rich Messages support
 * Formats text with HTML styling (bold, italic, lists, code)
 */
export function formatRichMessage(text: string): string {
  let formatted = text;

  // Bold: **text** or __text__
  formatted = formatted.replace(/\*\*(.*?)\*\*/g, "<b>$1</b>");
  formatted = formatted.replace(/__(.*?)__/g, "<b>$1</b>");

  // Italic: *text* or _text_
  formatted = formatted.replace(/\*(.*?)\*/g, "<i>$1</i>");
  formatted = formatted.replace(/_(.*?)_/g, "<i>$1</i>");

  // Code: `text`
  formatted = formatted.replace(/`(.*?)`/g, "<code>$1</code>");

  // Lists: - item or * item
  formatted = formatted.replace(/^[-*]\s+(.+)$/gm, "• $1");

  return formatted;
}

/**
 * Telegram Bot API 10.1: Send message with HTML formatting
 */
export async function sendMessageFormatted(
  botToken: string,
  chatId: number,
  text: string,
): Promise<TelegramApiResponse<unknown>> {
  const formattedText = formatRichMessage(text);

  const res = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: chatId,
      text: formattedText,
      parse_mode: "HTML",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  return (await res.json()) as TelegramApiResponse<unknown>;
}
