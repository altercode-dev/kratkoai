import { TicketPriority, AIResult } from "../types/env";
import type { LlmProvider, LlmMessage } from "../ports";
import { createLogger } from "../utils/logger";

/** The two providers the complexity router can choose between. */
export interface LlmProviders {
  workersAi: LlmProvider | null;
  openRouter: LlmProvider | null;
}

type ProviderName = "workers-ai" | "openrouter";

interface AIConfig {
  provider: ProviderName;
  model: string;
  maxTokens: number;
  temperature: number;
  /** Confidence to assume when the model returns parseable JSON without one. */
  parsedConfidence: number;
  /** Confidence to assume when no JSON could be extracted at all. */
  unparsedConfidence: number;
}

const WORKERS_AI_DEFAULTS = { parsedConfidence: 70, unparsedConfidence: 60 };
const OPENROUTER_DEFAULTS = { parsedConfidence: 75, unparsedConfidence: 70 };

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
      ...WORKERS_AI_DEFAULTS,
    };
  }

  if (length < 50) {
    return {
      provider: "workers-ai",
      model: "@cf/mistralai/mistral-7b-instruct-v0.3",
      maxTokens: 512,
      temperature: 0.3,
      ...WORKERS_AI_DEFAULTS,
    };
  }

  return {
    provider: "openrouter",
    model: "openai/gpt-4o-mini",
    maxTokens: 1024,
    temperature: 0.3,
    ...OPENROUTER_DEFAULTS,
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

const DEFAULT_REPLY = "Спасибо за обращение! Мы скоро свяжемся с вами.";

function parseAIResponse(content: string, config: AIConfig): AIResult {
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    const parsed: unknown = JSON.parse(jsonMatch[0]);
    if (typeof parsed === "object" && parsed !== null) {
      const p = parsed as Record<string, unknown>;
      return {
        reply: typeof p.reply === "string" ? p.reply : DEFAULT_REPLY,
        category: typeof p.category === "string" ? p.category : "Other",
        priority: extractPriority(typeof p.priority === "string" ? p.priority : "P2"),
        confidence: typeof p.confidence === "number" ? p.confidence : config.parsedConfidence,
      };
    }
  }

  return {
    reply: content || DEFAULT_REPLY,
    category: "Other",
    priority: "P2",
    confidence: config.unparsedConfidence,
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

async function run(
  provider: LlmProvider,
  messages: LlmMessage[],
  config: AIConfig,
): Promise<AIResult> {
  const { content } = await provider.complete({
    messages,
    model: config.model,
    maxTokens: config.maxTokens,
    temperature: config.temperature,
  });
  return parseAIResponse(content, config);
}

export async function callAI(
  userText: string,
  knowledge: string,
  providers: LlmProviders,
): Promise<AIResult> {
  const config = routeByComplexity(userText);
  const messages: LlmMessage[] = [
    { role: "system", content: buildSystemPrompt(knowledge) },
    { role: "user", content: userText },
  ];

  const logger = createLogger();
  const primary = config.provider === "workers-ai" ? providers.workersAi : providers.openRouter;

  try {
    if (config.provider === "workers-ai" && primary) {
      return await run(primary, messages, config);
    }
    if (providers.openRouter) {
      return await run(providers.openRouter, messages, {
        ...config,
        ...OPENROUTER_DEFAULTS,
      });
    }
  } catch (error) {
    logger.error("AI call failed", { provider: config.provider, error: String(error) });

    // Workers AI failures fall through to OpenRouter; an OpenRouter failure
    // has nowhere left to go and drops to the rule-based reply.
    if (config.provider === "workers-ai" && providers.openRouter) {
      try {
        return await run(providers.openRouter, messages, {
          ...config,
          ...OPENROUTER_DEFAULTS,
        });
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

export { buildSystemPrompt };
