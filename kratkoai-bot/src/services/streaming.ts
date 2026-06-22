import { Env, AIResult, TicketPriority, AuthContext } from "../types/env";
import { streamSSE } from "hono/streaming";
import { Context } from "hono";
import { queryKnowledge } from "./rag";
import { validateUserInput, validateAIOutput, calculateConfidenceScore } from "./guardrails";

function extractPriority(s: string): TicketPriority {
  if (s === "P1" || s === "P2" || s === "P3") return s;
  return "P2";
}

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

export async function streamAIResponse(c: Context<{ Bindings: Env; Variables: { auth: AuthContext } }>): Promise<Response> {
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

  const authCtx = c.get("auth") as { orgId: string } | undefined;
  const orgId = authCtx?.orgId ?? "";

  let contextKB = "";
  try {
    contextKB = await queryKnowledge(orgId, userMessage, c.env);
  } catch {
    // RAG unavailable, proceed without context
  }

  const systemPrompt = buildSystemPrompt(contextKB);
  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userMessage },
  ];

  const model = "@cf/meta/llama-3.1-8b-instruct" as keyof AiModels;

  try {
    const aiStream = await c.env.AI.run(model, {
      messages,
      stream: true,
      max_tokens: 512,
      temperature: 0.3,
    });

    return streamSSE(c, async (stream) => {
      let fullResponse = "";
      const decoder = new TextDecoder();
      const reader = (aiStream as ReadableStream).getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split("\n");
          for (const line of lines) {
            if (line.startsWith("data: ")) {
              const data = line.slice(6).trim();
              if (data === "[DONE]") continue;
              try {
                const parsed = JSON.parse(data);
                if (parsed.response) {
                  fullResponse += parsed.response;
                  await stream.writeSSE({
                    data: JSON.stringify({ type: "token", content: parsed.response }),
                    event: "token",
                  });
                }
              } catch {
                // skip malformed chunks
              }
            }
          }
        }

        const outputCheck = validateAIOutput(fullResponse, {
          knowledgeBase: contextKB,
          userMessage,
        });

        const confidence = calculateConfidenceScore(
          { reply: fullResponse, category: "Other" },
          { chunksFound: contextKB ? 1 : 0, chunks: contextKB ? [contextKB] : [], llmConfidence: 70 },
        );

        await stream.writeSSE({
          data: JSON.stringify({
            type: "done",
            confidence,
            grounded: outputCheck.valid,
          }),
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
  } catch (error) {
    console.error("[stream] AI unavailable:", error);
    return c.json({
      reply: "Спасибо за обращение! Мы скоро свяжемся с вами.",
      category: "Other",
      priority: "P2",
      confidence: 40,
      streamed: false,
    });
  }
}
