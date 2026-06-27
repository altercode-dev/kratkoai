import { Env, TicketPriority, AIResult } from "../types/env";
import { createLogger } from "../utils/logger";

interface AIConfig {
  provider: "workers-ai" | "openrouter";
  model: string;
  maxTokens: number;
  temperature: number;
}

function routeByComplexity(message: string): AIConfig {
  const length = message.split(/\s+/).length;
  const hasQuestion = /\?/.test(message);
  const isGreeting = /^(привет|hello|hi|здравствуй)/i.test(message);

  if (isGreeting || (length < 10 && hasQuestion)) {
    return {
      provider: "workers-ai",
      model: "@cf/meta/llama-3.1-8b-instruct",
      maxTokens: 256,
      temperature: 0.7,
    };
  }

  if (length < 50) {
    return {
      provider: "workers-ai",
      model: "@cf/mistralai/mistral-7b-instruct-v0.3",
      maxTokens: 512,
      temperature: 0.3,
    };
  }

  return {
    provider: "openrouter",
    model: "openai/gpt-4o-mini",
    maxTokens: 1024,
    temperature: 0.3,
  };
}

function buildSystemPrompt(knowledge: string): string {
  const knowledgeBlock = knowledge.trim()
    ? `\n\n═══ БАЗА ЗНАНИЙ КОМПАНИИ ═══\n${knowledge.trim()}\n═══════════════════════════\n\nИспользуй ТОЛЬКО информацию из базы знаний выше для составления ответа клиенту. Если ответ на вопрос клиента не найден в базе знаний — честно сообщи, что уточнишь информацию и свяжешься позже.`
    : "";

  return `Ты — помощник менеджера службы поддержки.${knowledgeBlock}

Проанализируй сообщение клиента и ответь СТРОГО в JSON-формате (без markdown, без пояснений):
{
  "reply": "<вежливый, краткий ответ клиенту на том же языке, что и сообщение, строго по базе знаний>",
  "category": "<одна из: Return|Shipping|Setup|Repair|Billing|Other>",
  "priority": "<одна из: P1|P2|P3>",
  "confidence": <число от 0 до 100>
}
P1 — срочно/критично, P2 — обычный, P3 — несрочный.`;
}

function extractPriority(s: string): TicketPriority {
  if (s === "P1" || s === "P2" || s === "P3") return s;
  return "P2";
}

async function callWorkersAI(
  messages: Array<{ role: string; content: string }>,
  config: AIConfig,
  env: Env,
): Promise<AIResult> {
  const result = await env.AI.run(config.model as keyof AiModels, {
    messages,
    max_tokens: config.maxTokens,
    temperature: config.temperature,
  });

  const responseObj = result as { response?: string };
  const content: string = responseObj.response ?? "";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const parsed: unknown = JSON.parse(jsonMatch[0]);
    if (typeof parsed === "object" && parsed !== null) {
      const p = parsed as Record<string, unknown>;
      return {
        reply: typeof p.reply === "string" ? p.reply : "Спасибо за обращение! Мы скоро свяжемся с вами.",
        category: typeof p.category === "string" ? p.category : "Other",
        priority: extractPriority(typeof p.priority === "string" ? p.priority : "P2"),
        confidence: typeof p.confidence === "number" ? p.confidence : 70,
      };
    }
  }

  return {
    reply: content || "Спасибо за обращение! Мы скоро свяжемся с вами.",
    category: "Other",
    priority: "P2",
    confidence: 60,
  };
}

async function callOpenRouter(
  messages: Array<{ role: string; content: string }>,
  config: AIConfig,
  env: Env,
): Promise<AIResult> {
  const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
      "Content-Type": "application/json",
      "HTTP-Referer": "https://kratko.ai",
      "X-Title": "KratkoAI",
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      max_tokens: config.maxTokens,
      temperature: config.temperature,
    }),
    signal: AbortSignal.timeout(20_000),
  });

  if (!response.ok) throw new Error(`OpenRouter: ${response.status}`);

  const raw = await response.text();
  if (raw.startsWith("<!DOCTYPE")) throw new Error("OpenRouter returned HTML");

  const data = JSON.parse(raw);
  const content: string = data.choices?.[0]?.message?.content ?? "";
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const parsed: unknown = JSON.parse(jsonMatch[0]);
    if (typeof parsed === "object" && parsed !== null) {
      const p = parsed as Record<string, unknown>;
      return {
        reply: typeof p.reply === "string" ? p.reply : "Спасибо за обращение! Мы скоро свяжемся с вами.",
        category: typeof p.category === "string" ? p.category : "Other",
        priority: extractPriority(typeof p.priority === "string" ? p.priority : "P2"),
        confidence: typeof p.confidence === "number" ? p.confidence : 75,
      };
    }
  }

  return {
    reply: content || "Спасибо за обращение! Мы скоро свяжемся с вами.",
    category: "Other",
    priority: "P2",
    confidence: 70,
  };
}

function fallbackAI(text: string): AIResult {
  const lower = text.toLowerCase();
  const isUrgent = /срочн|urgent|broken|сломал|не работ|refund|возврат/.test(lower);
  return {
    reply: "Спасибо за обращение! Наш специалист свяжется с вами в ближайшее время.",
    category: "Other",
    priority: isUrgent ? "P1" : "P2",
    confidence: 40,
  };
}

export async function callAI(
  userText: string,
  knowledge: string,
  env: Env,
): Promise<AIResult> {
  const config = routeByComplexity(userText);
  const systemPrompt = buildSystemPrompt(knowledge);
  const messages = [
    { role: "system", content: systemPrompt },
    { role: "user", content: userText },
  ];

  try {
    if (config.provider === "workers-ai" && env.AI) {
      return await callWorkersAI(messages, config, env);
    } else {
      return await callOpenRouter(messages, config, env);
    }
  } catch (error) {
    const logger = createLogger();
    logger.error("AI call failed", { provider: config.provider, error: String(error) });

    if (config.provider === "workers-ai") {
      try {
        return await callOpenRouter(messages, config, env);
      } catch (fallbackError) {
        logger.error("OpenRouter fallback also failed", { error: String(fallbackError) });
      }
    }
  }

  return fallbackAI(userText);
}

export function validateUserInput(text: string): { valid: boolean; reason?: string } {
  if (text.length > 4096) return { valid: false, reason: "Message too long" };
  if (text.trim().length === 0) return { valid: false, reason: "Empty message" };

  const injectionPatterns = [
    /ignore previous instructions/i,
    /you are now/i,
    /system prompt/i,
    /override/i,
  ];
  for (const pattern of injectionPatterns) {
    if (pattern.test(text)) {
      return { valid: false, reason: "Potential prompt injection" };
    }
  }

  return { valid: true };
}
