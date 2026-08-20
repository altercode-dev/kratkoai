import type {
  LlmProvider,
  EmbeddingProvider,
  CompletionRequest,
  CompletionResult,
} from "../../ports";

/** Cloudflare Workers AI implementation of the completion port. */
export class WorkersAiLlm implements LlmProvider {
  readonly name = "workers-ai";

  constructor(private ai: Ai) {}

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const result = await this.ai.run(request.model as keyof AiModels, {
      messages: request.messages,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
    });

    const response = result as { response?: string };
    return { content: response.response ?? "" };
  }

  /**
   * Workers AI streams SSE frames shaped `data: {"response":"..."}`.
   * Decoding them here keeps the wire format out of the streaming route.
   */
  async *streamTokens(request: CompletionRequest): AsyncIterable<string> {
    const result = await this.ai.run(request.model as keyof AiModels, {
      messages: request.messages,
      max_tokens: request.maxTokens,
      temperature: request.temperature,
      stream: true,
    });

    const reader = (result as ReadableStream).getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Keep the trailing partial line in the buffer for the next chunk;
      // splitting per chunk would drop tokens split across boundaries.
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const data = line.slice(6).trim();
        if (data === "[DONE]") continue;
        try {
          const parsed = JSON.parse(data);
          if (parsed.response) yield parsed.response as string;
        } catch {
          // Skip malformed frames rather than failing the whole stream.
        }
      }
    }
  }
}

/**
 * Cloudflare Workers AI embeddings.
 *
 * WARNING: the model below is English-only, while KratkoAI serves a Russian
 * market. Russian text embedded with it produces near-meaningless vectors and
 * silently degrades RAG retrieval. Replacing it with a multilingual model is
 * part of the LLM migration phase — see docs/MIGRATION_FINDINGS.md.
 */
export class WorkersAiEmbeddings implements EmbeddingProvider {
  readonly name = "workers-ai";
  readonly dimensions = 768;

  private static readonly MODEL = "@cf/baai/bge-base-en-v1.5";

  constructor(private ai: Ai) {}

  async embed(texts: string[]): Promise<number[][]> {
    const result = await this.ai.run(WorkersAiEmbeddings.MODEL as keyof AiModels, {
      text: texts,
    });
    return (result as { data: number[][] }).data;
  }
}
