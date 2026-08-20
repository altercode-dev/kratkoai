import type {
  LlmProvider,
  EmbeddingProvider,
  CompletionRequest,
  CompletionResult,
} from "../../ports";

/**
 * YandexGPT Foundation Models adapter.
 *
 * Replaces both Workers AI and OpenRouter. The OpenRouter path was sending
 * the text of customer support conversations to a US API, which is a
 * cross-border transfer of personal data under 152-FZ — see
 * docs/MIGRATION_FINDINGS.md finding 3. Everything here stays in-region.
 */

const API_BASE = "https://llm.api.cloud.yandex.net/foundationModels/v1";
const REQUEST_TIMEOUT_MS = 30_000;

/** Yandex embedding vectors are 256-wide, unlike bge-base's 768. */
const EMBEDDING_DIMENSIONS = 256;

/**
 * Yandex embeds one text per request — there is no batch endpoint. Chunked
 * ingest would otherwise open one connection per chunk all at once.
 */
const EMBED_CONCURRENCY = 4;

export interface YandexGptConfig {
  /** Yandex Cloud folder the models are billed to. */
  folderId: string;
  /** Service account API key, sent as `Authorization: Api-Key ...`. */
  apiKey: string;
  /** Model name, e.g. "yandexgpt-lite" or "yandexgpt". */
  model?: string;
  /** Override for tests. */
  baseUrl?: string;
}

interface CompletionResponse {
  result?: {
    alternatives?: Array<{ message?: { role?: string; text?: string }; status?: string }>;
  };
}

interface EmbeddingResponse {
  embedding?: number[];
}

function authHeaders(apiKey: string): Record<string, string> {
  return {
    Authorization: `Api-Key ${apiKey}`,
    "Content-Type": "application/json",
  };
}

async function postJson<T>(url: string, apiKey: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: authHeaders(apiKey),
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    // Yandex returns a JSON error envelope; include it, since "400" alone
    // does not distinguish a bad model URI from a quota rejection.
    const detail = await response.text().catch(() => "");
    throw new Error(`YandexGPT ${response.status}: ${detail.slice(0, 300)}`);
  }

  return response.json() as Promise<T>;
}

/** Run tasks with bounded concurrency, preserving input order. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;

  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index], index);
    }
  });

  await Promise.all(workers);
  return results;
}

export class YandexGptLlm implements LlmProvider {
  readonly name = "yandexgpt";

  private baseUrl: string;
  private model: string;

  constructor(private config: YandexGptConfig) {
    this.baseUrl = config.baseUrl ?? API_BASE;
    this.model = config.model ?? "yandexgpt-lite";
  }

  private modelUri(override?: string): string {
    return `gpt://${this.config.folderId}/${override ?? this.model}/latest`;
  }

  /**
   * Yandex uses `text` where OpenAI-style APIs use `content`, and has no
   * "system" role distinct from the first message — a system prompt is sent
   * with role "system" and honoured as the instruction.
   */
  private toYandexMessages(request: CompletionRequest) {
    return request.messages.map((m) => ({ role: m.role, text: m.content }));
  }

  private requestBody(request: CompletionRequest, stream: boolean) {
    return {
      modelUri: this.modelUri(request.model),
      completionOptions: {
        stream,
        temperature: request.temperature,
        maxTokens: String(request.maxTokens),
      },
      messages: this.toYandexMessages(request),
    };
  }

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const data = await postJson<CompletionResponse>(
      `${this.baseUrl}/completion`,
      this.config.apiKey,
      this.requestBody(request, false),
    );

    const text = data.result?.alternatives?.[0]?.message?.text ?? "";
    return { content: text };
  }

  /**
   * The streaming endpoint emits newline-delimited JSON, where each frame
   * carries the full text so far rather than a delta. Callers of the port
   * expect deltas, so the accumulated prefix is subtracted here.
   */
  async *streamTokens(request: CompletionRequest): AsyncIterable<string> {
    const response = await fetch(`${this.baseUrl}/completion`, {
      method: "POST",
      headers: authHeaders(this.config.apiKey),
      body: JSON.stringify(this.requestBody(request, true)),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    if (!response.ok || !response.body) {
      throw new Error(`YandexGPT stream ${response.status}`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let emitted = "";

    const deltaFrom = (line: string): string | null => {
      const trimmed = line.trim();
      if (!trimmed) return null;

      let frame: CompletionResponse;
      try {
        frame = JSON.parse(trimmed);
      } catch {
        return null; // skip malformed frames rather than failing the stream
      }

      const soFar = frame.result?.alternatives?.[0]?.message?.text ?? "";
      if (soFar.length <= emitted.length) return null;

      const delta = soFar.slice(emitted.length);
      emitted = soFar;
      return delta;
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Hold the trailing partial line back for the next chunk.
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";

      for (const line of lines) {
        const delta = deltaFrom(line);
        if (delta !== null) yield delta;
      }
    }

    // The final frame usually arrives without a trailing newline, so it is
    // still sitting in the buffer here. Dropping it would silently truncate
    // every response.
    const tail = deltaFrom(buffer);
    if (tail !== null) yield tail;
  }
}

export interface YandexEmbeddingConfig extends YandexGptConfig {
  /** Model for indexed passages. */
  documentModel?: string;
  /** Model for search queries. */
  queryModel?: string;
}

/**
 * YandexGPT text embeddings.
 *
 * Asymmetric by design: `text-search-doc` embeds passages, `text-search-query`
 * embeds queries, and the pair is trained to match across the two. This also
 * replaces `@cf/baai/bge-base-en-v1.5`, an English-only model that was being
 * used on Russian text — see docs/MIGRATION_FINDINGS.md finding 2.
 */
export class YandexEmbeddings implements EmbeddingProvider {
  readonly name = "yandexgpt";
  readonly dimensions = EMBEDDING_DIMENSIONS;

  private baseUrl: string;
  private documentModel: string;
  private queryModel: string;

  constructor(private config: YandexEmbeddingConfig) {
    this.baseUrl = config.baseUrl ?? API_BASE;
    this.documentModel = config.documentModel ?? "text-search-doc";
    this.queryModel = config.queryModel ?? "text-search-query";
  }

  private modelUri(model: string): string {
    return `emb://${this.config.folderId}/${model}/latest`;
  }

  private async embedOne(text: string, model: string): Promise<number[]> {
    const data = await postJson<EmbeddingResponse>(
      `${this.baseUrl}/textEmbedding`,
      this.config.apiKey,
      { modelUri: this.modelUri(model), text },
    );

    if (!data.embedding || data.embedding.length === 0) {
      throw new Error("YandexGPT returned an empty embedding");
    }
    return data.embedding;
  }

  async embedDocuments(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];
    return mapWithConcurrency(texts, EMBED_CONCURRENCY, (text) =>
      this.embedOne(text, this.documentModel),
    );
  }

  async embedQuery(text: string): Promise<number[]> {
    return this.embedOne(text, this.queryModel);
  }
}
