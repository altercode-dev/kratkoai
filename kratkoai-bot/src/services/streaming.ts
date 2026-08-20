import { streamSSE } from "hono/streaming";
import { Context } from "hono";
import { AppEnv } from "../types/hono";
import { queryKnowledge } from "./rag";
import { validateUserInput, validateAIOutput, calculateConfidenceScore } from "./guardrails";

const STREAM_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const MAX_TOKENS = 512;
const TEMPERATURE = 0.3;

function buildSystemPrompt(contextKB: string): string {
  const knowledgeBlock = contextKB.trim()
    ? `\n\n═══ БАЗА ЗНАНИЙ КОМПАНИИ ═══\n${contextKB.trim()}\n═══════════════════════════\n\nИспользуй ТОЛЬКО информацию из базы знаний выше для составления ответа клиенту.`
    : "";

  return `Ты — помощник менеджера службы поддержки.${knowledgeBlock}

Проанализируй сообщение клиента и ответь СТРОГО в JSON-формате (без markdown, без пояснений):
{
  "reply": "<вежливый, краткий ответ клиенту>",
  "category": "<одна из: Return|Shipping|Setup|Repair|Billing|Other>",
  "priority": "<одна из: P1|P2|P3>",
  "confidence": <число от 0 до 100>
}`;
}

const UNAVAILABLE_RESPONSE = {
  reply: "Спасибо за обращение! Мы скоро свяжемся с вами.",
  category: "Other",
  priority: "P2",
  confidence: 40,
  streamed: false,
};

export async function streamAIResponse(c: Context<AppEnv>): Promise<Response> {
  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object") return c.json({ error: "Invalid body" }, 400);
  const b = body as Record<string, unknown>;
  if (typeof b.message !== "string") return c.json({ error: "message required" }, 400);

  const userMessage = b.message;
  const inputCheck = validateUserInput(userMessage);
  if (!inputCheck.valid) return c.json({ error: inputCheck.reason }, 400);

  const svc = c.get("services");
  const orgId = c.get("auth")?.orgId ?? "";

  let contextKB = "";
  try {
    contextKB = await queryKnowledge(orgId, userMessage, svc.vectors, svc.embeddings);
  } catch {
    // RAG unavailable, proceed without context
  }

  const provider = svc.llm.workersAi;
  if (!provider?.streamTokens) {
    return c.json(UNAVAILABLE_RESPONSE);
  }

  const request = {
    messages: [
      { role: "system" as const, content: buildSystemPrompt(contextKB) },
      { role: "user" as const, content: userMessage },
    ],
    model: STREAM_MODEL,
    maxTokens: MAX_TOKENS,
    temperature: TEMPERATURE,
  };

  let tokens: AsyncIterable<string>;
  try {
    tokens = provider.streamTokens(request);
  } catch (error) {
    console.error("[stream] AI unavailable:", error);
    return c.json(UNAVAILABLE_RESPONSE);
  }

  return streamSSE(c, async (stream) => {
    let fullResponse = "";

    try {
      for await (const token of tokens) {
        fullResponse += token;
        await stream.writeSSE({
          data: JSON.stringify({ type: "token", content: token }),
          event: "token",
        });
      }

      const outputCheck = validateAIOutput(fullResponse, {
        knowledgeBase: contextKB,
        userMessage,
      });

      const confidence = calculateConfidenceScore(
        { reply: fullResponse, category: "Other" },
        {
          chunksFound: contextKB ? 1 : 0,
          chunks: contextKB ? [contextKB] : [],
          llmConfidence: 70,
        },
      );

      await stream.writeSSE({
        data: JSON.stringify({ type: "done", confidence, grounded: outputCheck.valid }),
        event: "done",
      });
    } catch (err) {
      console.error("[stream] Error:", err);
      await stream.writeSSE({
        data: JSON.stringify({ type: "error", message: "Stream interrupted" }),
        event: "error",
      });
    }
  });
}
