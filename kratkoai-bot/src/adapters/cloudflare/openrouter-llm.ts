import type { LlmProvider, CompletionRequest, CompletionResult } from "../../ports";

const REQUEST_TIMEOUT_MS = 20_000;

/**
 * OpenRouter implementation of the completion port.
 *
 * COMPLIANCE: this sends message content to a US API. For KratkoAI that
 * content is customer support conversations — personal data under 152-FZ,
 * and routing it abroad is a cross-border transfer. This adapter must not be
 * registered in the Russian deployment; it exists so current behaviour is
 * preserved until the YandexGPT adapter replaces it.
 */
export class OpenRouterLlm implements LlmProvider {
  readonly name = "openrouter";

  constructor(private apiKey: string) {}

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://kratko.ai",
        "X-Title": "KratkoAI",
      },
      body: JSON.stringify({
        model: request.model,
        messages: request.messages,
        max_tokens: request.maxTokens,
        temperature: request.temperature,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok) throw new Error(`OpenRouter: ${response.status}`);

    const raw = await response.text();
    if (raw.startsWith("<!DOCTYPE")) throw new Error("OpenRouter returned HTML");

    const data = JSON.parse(raw);
    return { content: data.choices?.[0]?.message?.content ?? "" };
  }
}
