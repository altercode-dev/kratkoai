import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { YandexGptLlm, YandexEmbeddings } from "../src/adapters/yandex/yandex-gpt";

const CONFIG = {
  folderId: "b1gfolder",
  apiKey: "test-key",
  baseUrl: "https://fake.yandex/foundationModels/v1",
};

interface Call {
  url: string;
  headers: Record<string, string>;
  body: Record<string, any>;
}

let calls: Call[];

function mockFetch(handler: (call: Call) => Response | Promise<Response>) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    const call: Call = {
      url: String(url),
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)),
    };
    calls.push(call);
    return handler(call);
  });
}

function completionResponse(text: string): Response {
  return new Response(
    JSON.stringify({ result: { alternatives: [{ message: { role: "assistant", text } }] } }),
    { status: 200 },
  );
}

/** Newline-delimited frames, each carrying the full text so far. */
function streamResponse(cumulative: string[]): Response {
  const body = cumulative
    .map((text) => JSON.stringify({ result: { alternatives: [{ message: { text } }] } }))
    .join("\n");
  return new Response(body, { status: 200 });
}

beforeEach(() => {
  calls = [];
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("YandexGptLlm", () => {
  it("returns the first alternative's text", async () => {
    mockFetch(() => completionResponse('{"reply":"Здравствуйте"}'));

    const llm = new YandexGptLlm(CONFIG);
    const result = await llm.complete({
      messages: [{ role: "user", content: "привет" }],
      maxTokens: 256,
      temperature: 0.3,
    });

    expect(result.content).toBe('{"reply":"Здравствуйте"}');
  });

  it("authenticates with an Api-Key header", async () => {
    mockFetch(() => completionResponse("ok"));

    await new YandexGptLlm(CONFIG).complete({
      messages: [{ role: "user", content: "hi" }],
      maxTokens: 10,
      temperature: 0,
    });

    expect(calls[0].headers.Authorization).toBe("Api-Key test-key");
    expect(calls[0].url).toBe("https://fake.yandex/foundationModels/v1/completion");
  });

  it("maps message content onto Yandex's `text` field", async () => {
    mockFetch(() => completionResponse("ok"));

    await new YandexGptLlm(CONFIG).complete({
      messages: [
        { role: "system", content: "Ты помощник" },
        { role: "user", content: "Где заказ?" },
      ],
      maxTokens: 512,
      temperature: 0.7,
    });

    expect(calls[0].body.messages).toEqual([
      { role: "system", text: "Ты помощник" },
      { role: "user", text: "Где заказ?" },
    ]);
  });

  it("builds a model URI from the folder id", async () => {
    mockFetch(() => completionResponse("ok"));

    await new YandexGptLlm({ ...CONFIG, model: "yandexgpt" }).complete({
      messages: [{ role: "user", content: "hi" }],
      maxTokens: 10,
      temperature: 0,
    });

    expect(calls[0].body.modelUri).toBe("gpt://b1gfolder/yandexgpt/latest");
  });

  it("sends maxTokens as a string, as the API requires", async () => {
    mockFetch(() => completionResponse("ok"));

    await new YandexGptLlm(CONFIG).complete({
      messages: [{ role: "user", content: "hi" }],
      maxTokens: 1024,
      temperature: 0.3,
    });

    expect(calls[0].body.completionOptions).toEqual({
      stream: false,
      temperature: 0.3,
      maxTokens: "1024",
    });
  });

  it("returns empty content when the model produced no alternatives", async () => {
    mockFetch(() => new Response(JSON.stringify({ result: { alternatives: [] } }), { status: 200 }));

    const result = await new YandexGptLlm(CONFIG).complete({
      messages: [{ role: "user", content: "hi" }],
      maxTokens: 10,
      temperature: 0,
    });

    expect(result.content).toBe("");
  });

  it("includes the API's error body in the thrown message", async () => {
    mockFetch(() => new Response('{"message":"quota exceeded"}', { status: 429 }));

    await expect(
      new YandexGptLlm(CONFIG).complete({
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 10,
        temperature: 0,
      }),
    ).rejects.toThrow(/429.*quota exceeded/);
  });

  describe("streaming", () => {
    it("yields deltas from frames that carry cumulative text", async () => {
      mockFetch(() => streamResponse(["Здрав", "Здравствуй", "Здравствуйте!"]));

      const chunks: string[] = [];
      for await (const token of new YandexGptLlm(CONFIG).streamTokens({
        messages: [{ role: "user", content: "привет" }],
        maxTokens: 100,
        temperature: 0.3,
      })) {
        chunks.push(token);
      }

      expect(chunks).toEqual(["Здрав", "ствуй", "те!"]);
      expect(chunks.join("")).toBe("Здравствуйте!");
    });

    it("sets the stream flag on the request", async () => {
      mockFetch(() => streamResponse(["a"]));

      const iterator = new YandexGptLlm(CONFIG).streamTokens({
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 10,
        temperature: 0,
      });
      for await (const _ of iterator) { /* drain */ }

      expect(calls[0].body.completionOptions.stream).toBe(true);
    });

    it("skips malformed frames without failing the stream", async () => {
      mockFetch(
        () =>
          new Response(
            [
              JSON.stringify({ result: { alternatives: [{ message: { text: "ok" } }] } }),
              "{ not json",
              JSON.stringify({ result: { alternatives: [{ message: { text: "ok then" } }] } }),
            ].join("\n"),
            { status: 200 },
          ),
      );

      const chunks: string[] = [];
      for await (const token of new YandexGptLlm(CONFIG).streamTokens({
        messages: [{ role: "user", content: "hi" }],
        maxTokens: 10,
        temperature: 0,
      })) {
        chunks.push(token);
      }

      expect(chunks.join("")).toBe("ok then");
    });
  });
});

describe("YandexEmbeddings", () => {
  function embeddingResponse(vector: number[]): Response {
    return new Response(JSON.stringify({ embedding: vector }), { status: 200 });
  }

  it("uses the document model for passages", async () => {
    mockFetch(() => embeddingResponse([0.1, 0.2]));

    await new YandexEmbeddings(CONFIG).embedDocuments(["текст документа"]);

    expect(calls[0].url).toBe("https://fake.yandex/foundationModels/v1/textEmbedding");
    expect(calls[0].body.modelUri).toBe("emb://b1gfolder/text-search-doc/latest");
    expect(calls[0].body.text).toBe("текст документа");
  });

  it("uses the query model for searches", async () => {
    mockFetch(() => embeddingResponse([0.3]));

    await new YandexEmbeddings(CONFIG).embedQuery("где мой заказ");

    expect(calls[0].body.modelUri).toBe("emb://b1gfolder/text-search-query/latest");
  });

  it("embeds each text separately and preserves input order", async () => {
    // Yandex has no batch endpoint, and concurrent requests can complete out
    // of order — the vectors must still line up with their chunks.
    mockFetch(async (call) => {
      const n = Number(call.body.text);
      await new Promise((resolve) => setTimeout(resolve, (5 - n) * 5));
      return embeddingResponse([n]);
    });

    const vectors = await new YandexEmbeddings(CONFIG).embedDocuments(["1", "2", "3", "4", "5"]);

    expect(vectors).toEqual([[1], [2], [3], [4], [5]]);
    expect(calls).toHaveLength(5);
  });

  it("reports 256 dimensions", () => {
    expect(new YandexEmbeddings(CONFIG).dimensions).toBe(256);
  });

  it("treats an empty input as a no-op", async () => {
    mockFetch(() => embeddingResponse([1]));
    expect(await new YandexEmbeddings(CONFIG).embedDocuments([])).toEqual([]);
    expect(calls).toHaveLength(0);
  });

  it("throws when the API returns an empty vector", async () => {
    mockFetch(() => new Response(JSON.stringify({ embedding: [] }), { status: 200 }));

    await expect(new YandexEmbeddings(CONFIG).embedQuery("q")).rejects.toThrow(/empty embedding/);
  });
});
