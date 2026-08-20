/**
 * Large language model port.
 *
 * Backed by Workers AI and OpenRouter today; YandexGPT with a GigaChat
 * fallback after the migration.
 *
 * NOTE: the OpenRouter implementation sends message content to a US API,
 * which is a cross-border transfer of personal data under 152-FZ. It must
 * not remain in the deployed Russian stack — see the migration plan.
 */

export interface LlmMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionRequest {
  messages: LlmMessage[];
  maxTokens: number;
  temperature: number;
  /** Provider-specific model identifier, resolved by the adapter. */
  model?: string;
}

export interface CompletionResult {
  /** Raw text returned by the model, before any JSON parsing. */
  content: string;
}

export interface LlmProvider {
  /** Stable name for logging and fallback bookkeeping, e.g. "workers-ai". */
  readonly name: string;
  complete(request: CompletionRequest): Promise<CompletionResult>;

  /**
   * Yield response text as it arrives, already decoded from whatever wire
   * format the provider uses. Absent when the provider cannot stream, so
   * callers must check before using it.
   */
  streamTokens?(request: CompletionRequest): AsyncIterable<string>;
}

export interface EmbeddingProvider {
  readonly name: string;
  /** Returns one vector per input string, in the same order. */
  embed(texts: string[]): Promise<number[][]>;
  /** Vector width, so the vector store can be provisioned to match. */
  readonly dimensions: number;
}
