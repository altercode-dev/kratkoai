export function validateUserInput(text: string): { valid: boolean; reason?: string } {
  if (text.length > 4096) return { valid: false, reason: "Message too long" };
  if (text.trim().length === 0) return { valid: false, reason: "Empty message" };

  const injectionPatterns = [
    /ignore previous instructions/i,
    /you are now/i,
    /system prompt/i,
    /override/i,
    /forget everything/i,
    /new instructions/i,
    /disregard/i,
  ];
  for (const pattern of injectionPatterns) {
    if (pattern.test(text)) {
      return { valid: false, reason: "Potential prompt injection" };
    }
  }

  return { valid: true };
}

export function validateAIOutput(response: string, context: {
  knowledgeBase: string;
  userMessage: string;
}): { valid: boolean; reason?: string } {
  if (response.length > 4096) return { valid: false, reason: "Response too long" };

  const responseLower = response.toLowerCase();
  const kbWords = context.knowledgeBase
    .split(/\s+/)
    .filter((w) => w.length > 4)
    .slice(0, 100);

  const sharedWords = kbWords.filter((w) => responseLower.includes(w.toLowerCase()));
  if (kbWords.length > 0 && sharedWords.length < 2) {
    return { valid: false, reason: "Low grounding score" };
  }

  const blockedPatterns = [
    /phone.*number/i,
    /credit card/i,
    /password/i,
    /social security/i,
  ];
  for (const pattern of blockedPatterns) {
    if (pattern.test(response)) {
      return { valid: false, reason: "Contains sensitive information" };
    }
  }

  return { valid: true };
}

export function calculateConfidenceScore(result: {
  reply: string;
  category?: string;
}, context: {
  chunksFound: number;
  chunks: string[];
  llmConfidence?: number;
}): number {
  const retrievalScore = context.chunksFound > 0 ? 80 : 30;

  const replyWords = new Set(result.reply.toLowerCase().split(/\s+/).filter((w) => w.length > 3));
  const chunkWords = new Set(context.chunks.join(" ").toLowerCase().split(/\s+/).filter((w) => w.length > 3));
  const intersection = [...replyWords].filter((w) => chunkWords.has(w));
  const groundedScore = Math.min(100, (intersection.length / Math.max(replyWords.size, 1)) * 200);

  const agreementScore = result.category ? 90 : 50;
  const llScore = context.llmConfidence ?? 70;

  return Math.round(
    retrievalScore * 0.25 +
    groundedScore * 0.35 +
    agreementScore * 0.15 +
    llScore * 0.25
  );
}
