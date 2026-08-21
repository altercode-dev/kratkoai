import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { QdrantStore, chunkIdToPointId } from "../src/adapters/qdrant/qdrant-store";

const CONFIG = {
  url: "https://qdrant.internal:6333",
  apiKey: "secret",
  collection: "knowledge-base",
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: any;
}

let calls: Call[];

function mockQdrant(handler?: (call: Call) => Response) {
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? "GET",
      path: String(url).replace(CONFIG.url, ""),
      headers: (init.headers ?? {}) as Record<string, string>,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    return handler?.(call) ?? new Response(JSON.stringify({ result: true }), { status: 200 });
  });
}

beforeEach(() => {
  calls = [];
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe("chunkIdToPointId", () => {
  it("produces a valid UUID from a string chunk id", async () => {
    // Qdrant rejects arbitrary strings as point ids; KratkoAI chunk ids are
    // shaped `${orgId}:chunk:${n}`, so they must be hashed into UUIDs.
    expect(await chunkIdToPointId("org_abc:chunk:3")).toMatch(UUID_PATTERN);
  });

  it("is deterministic, so re-ingesting overwrites rather than duplicates", async () => {
    const first = await chunkIdToPointId("org_abc:chunk:3");
    const second = await chunkIdToPointId("org_abc:chunk:3");
    expect(first).toBe(second);
  });

  it("separates chunks, organisations and similar ids", async () => {
    const ids = await Promise.all([
      chunkIdToPointId("org_abc:chunk:3"),
      chunkIdToPointId("org_abc:chunk:4"),
      chunkIdToPointId("org_xyz:chunk:3"),
      chunkIdToPointId("org_abc:chunk:30"),
    ]);
    expect(new Set(ids).size).toBe(4);
  });
});

describe("QdrantStore", () => {
  describe("upsert", () => {
    it("sends points with hashed ids and keeps the original in the payload", async () => {
      mockQdrant();

      await new QdrantStore(CONFIG).upsert([
        {
          id: "org_abc:chunk:0",
          values: [0.1, 0.2, 0.3],
          metadata: { orgId: "org_abc", text: "Возврат в течение 14 дней", chunkIndex: 0 },
        },
      ]);

      expect(calls).toHaveLength(1);
      expect(calls[0].method).toBe("PUT");
      expect(calls[0].path).toBe("/collections/knowledge-base/points?wait=true");

      const [point] = calls[0].body.points;
      expect(point.id).toMatch(UUID_PATTERN);
      expect(point.vector).toEqual([0.1, 0.2, 0.3]);
      expect(point.payload).toEqual({
        chunkId: "org_abc:chunk:0",
        orgId: "org_abc",
        text: "Возврат в течение 14 дней",
        chunkIndex: 0,
      });
    });

    it("sends the API key", async () => {
      mockQdrant();
      await new QdrantStore(CONFIG).upsert([
        { id: "c", values: [1], metadata: { orgId: "o", text: "t", chunkIndex: 0 } },
      ]);
      expect(calls[0].headers["api-key"]).toBe("secret");
    });

    it("omits the API key when none is configured", async () => {
      mockQdrant();
      await new QdrantStore({ url: CONFIG.url, collection: "c" }).upsert([
        { id: "c", values: [1], metadata: { orgId: "o", text: "t", chunkIndex: 0 } },
      ]);
      expect(calls[0].headers["api-key"]).toBeUndefined();
    });

    it("makes an empty batch a no-op", async () => {
      mockQdrant();
      await new QdrantStore(CONFIG).upsert([]);
      expect(calls).toHaveLength(0);
    });

    it("surfaces the API's error body", async () => {
      mockQdrant(() => new Response('{"status":{"error":"Wrong vector size"}}', { status: 400 }));

      await expect(
        new QdrantStore(CONFIG).upsert([
          { id: "c", values: [1], metadata: { orgId: "o", text: "t", chunkIndex: 0 } },
        ]),
      ).rejects.toThrow(/400.*Wrong vector size/);
    });
  });

  describe("query", () => {
    function searchResult() {
      return new Response(
        JSON.stringify({
          result: [
            {
              id: "d3b07384-d9a0-5f4c-b2f1-000000000000",
              score: 0.87,
              payload: { chunkId: "org_abc:chunk:2", orgId: "org_abc", text: "Условия возврата" },
            },
          ],
        }),
        { status: 200 },
      );
    }

    it("scopes the search to one organisation", async () => {
      mockQdrant(searchResult);

      await new QdrantStore(CONFIG).query([0.1, 0.2], { topK: 8, orgId: "org_abc" });

      expect(calls[0].path).toBe("/collections/knowledge-base/points/search");
      expect(calls[0].body).toEqual({
        vector: [0.1, 0.2],
        limit: 8,
        filter: { must: [{ key: "orgId", match: { value: "org_abc" } }] },
        with_payload: true,
      });
    });

    it("returns the original chunk id rather than the hashed point id", async () => {
      mockQdrant(searchResult);

      const matches = await new QdrantStore(CONFIG).query([0.1], { topK: 8, orgId: "org_abc" });

      expect(matches).toHaveLength(1);
      expect(matches[0].id).toBe("org_abc:chunk:2");
      expect(matches[0].score).toBe(0.87);
      expect(matches[0].metadata?.text).toBe("Условия возврата");
    });

    it("returns an empty list when nothing matched", async () => {
      mockQdrant(() => new Response(JSON.stringify({ result: [] }), { status: 200 }));
      expect(await new QdrantStore(CONFIG).query([0.1], { topK: 8, orgId: "o" })).toEqual([]);
    });
  });

  describe("deleteByOrg", () => {
    it("deletes by filter instead of throwing", async () => {
      // Vectorize had no filtered delete, so an erasure request could not
      // remove an organisation's vectors at all.
      mockQdrant();

      await new QdrantStore(CONFIG).deleteByOrg("org_abc");

      expect(calls[0].method).toBe("POST");
      expect(calls[0].path).toBe("/collections/knowledge-base/points/delete?wait=true");
      expect(calls[0].body).toEqual({
        filter: { must: [{ key: "orgId", match: { value: "org_abc" } }] },
      });
    });
  });

  describe("ensureCollection", () => {
    it("creates the collection and the tenant index when absent", async () => {
      mockQdrant((call) =>
        call.method === "GET"
          ? new Response("not found", { status: 404 })
          : new Response(JSON.stringify({ result: true }), { status: 200 }),
      );

      await new QdrantStore(CONFIG).ensureCollection({ dimensions: 256 });

      expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
        "GET /collections/knowledge-base",
        "PUT /collections/knowledge-base",
        "PUT /collections/knowledge-base/index",
      ]);
      expect(calls[1].body).toEqual({ vectors: { size: 256, distance: "Cosine" } });
      // Without this index every tenant-filtered query is a full scan.
      expect(calls[2].body).toEqual({ field_name: "orgId", field_schema: "keyword" });
    });

    it("does nothing when the collection already exists", async () => {
      mockQdrant(() => new Response(JSON.stringify({ result: {} }), { status: 200 }));

      await new QdrantStore(CONFIG).ensureCollection({ dimensions: 256 });

      expect(calls).toHaveLength(1);
      expect(calls[0].method).toBe("GET");
    });
  });
});
