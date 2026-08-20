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
