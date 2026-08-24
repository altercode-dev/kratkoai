import type { IdentityProvider, LlmProvider, CompletionRequest, CompletionResult } from "../../ports";
import { AuthContext } from "../../types/env";

/**
 * Stand-ins for local development.
 *
 * DEVELOPMENT ONLY. Both are constructed exclusively by runtime/dev-server.ts,
 * which refuses to start when NODE_ENV is production, and neither is reachable
 * from runtime/main.ts — the production bundle does not contain this file.
 */

export const DEV_USER_ID = "dev-user";
export const DEV_ORG_ID = "dev-org";

/**
 * Accepts any non-empty token and returns a fixed tenant.
 *
 * This is an authentication bypass. It is deliberately blunt rather than
 * subtly permissive, so nobody mistakes it for a configurable option.
 */
export class DevIdentityProvider implements IdentityProvider {
  async verifyToken(token: string): Promise<AuthContext | null> {
    if (!token) return null;
    return { userId: DEV_USER_ID, orgId: DEV_ORG_ID };
  }
}

/**
 * Canned LLM responses, so the pipeline can be demonstrated without Yandex
 * Cloud credentials. Replies are shaped like the JSON the real prompt asks
 * for, including the knowledge-base grounding behaviour.
 */
export class StubLlm implements LlmProvider {
  readonly name = "stub";

  async complete(request: CompletionRequest): Promise<CompletionResult> {
    const userMessage = request.messages.find((m) => m.role === "user")?.content ?? "";
    const systemPrompt = request.messages.find((m) => m.role === "system")?.content ?? "";
    const hasKnowledge = systemPrompt.includes("БАЗА ЗНАНИЙ")

    const lower = userMessage.toLowerCase();
    const urgent = /срочн|не работ|сломал|верните|возврат|refund/.test(lower);

    const category = /возврат|refund|верните/.test(lower)
      ? "Return"
      : /доставк|заказ|shipping/.test(lower)
        ? "Shipping"
        : /оплат|счёт|счет|billing/.test(lower)
          ? "Billing"
          : "Other";

    const reply = hasKnowledge
      ? `Спасибо за обращение! По вашему вопросу: ${summarise(userMessage)}. Подробности есть в нашей базе знаний — уточняю и возвращаюсь с точным ответом.`
      : `Спасибо за обращение! Мы получили ваше сообщение и специалист свяжется с вами в ближайшее время.`;

    return {
      content: JSON.stringify({
        reply,
        category,
        priority: urgent ? "P1" : "P2",
        confidence: hasKnowledge ? 88 : 62,
      }),
    };
  }

  async *streamTokens(request: CompletionRequest): AsyncIterable<string> {
    const { content } = await this.complete(request);
    for (const chunk of content.match(/.{1,12}/g) ?? []) {
      await new Promise((resolve) => setTimeout(resolve, 25));
      yield chunk;
    }
  }
}

function summarise(text: string): string {
  const trimmed = text.trim().replace(/\s+/g, " ");
  return trimmed.length > 60 ? `${trimmed.slice(0, 60)}…` : trimmed;
}
