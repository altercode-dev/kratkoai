import type { Container } from "../container";
import { createLogger } from "../utils/logger";

const DEFAULT_RETENTION_DAYS = 90;
const RETENTION_STATUSES = ["resolved", "closed"];

export interface RetentionResult {
  orgsProcessed: number;
  chatsDeleted: number;
  messagesDeleted: number;
}

async function retentionDaysFor(svc: Container, orgId: string): Promise<number> {
  if (!svc.settings) return DEFAULT_RETENTION_DAYS;

  try {
    const settings = await svc.settings.get(orgId);
    const configured = settings?.retention_days;
    if (typeof configured === "number" && configured > 0) return configured;
  } catch {
    // Fall through to the default.
  }
  return DEFAULT_RETENTION_DAYS;
}

export async function runRetention(svc: Container): Promise<RetentionResult> {
  const logger = createLogger();

  if (!svc.chats || !svc.gdpr) {
    logger.info("Retention skipped: database unavailable");
    return { orgsProcessed: 0, chatsDeleted: 0, messagesDeleted: 0 };
  }

  const orgIds = await svc.chats.listOrgIdsByStatus(RETENTION_STATUSES);

  let totalChatsDeleted = 0;
  let totalMessagesDeleted = 0;

  for (const orgId of orgIds) {
    const retentionDays = await retentionDaysFor(svc, orgId);

    const staleChatIds = await svc.gdpr.getStaleChats(orgId, retentionDays, RETENTION_STATUSES);
    if (staleChatIds.length === 0) continue;

    const messagesDeleted = await svc.gdpr.deleteMessagesByChatIds(staleChatIds);
    const chatsDeleted = await svc.gdpr.deleteChatsByIds(staleChatIds);

    for (const chatId of staleChatIds) {
      await svc.cache.delete(`chat:${orgId}:${chatId}`).catch(() => {});
    }

    totalChatsDeleted += chatsDeleted;
    totalMessagesDeleted += messagesDeleted;

    logger.info("Retention applied", { orgId, chatsDeleted, messagesDeleted, retentionDays });
  }

  logger.info("Retention complete", {
    orgsProcessed: orgIds.length,
    chatsDeleted: totalChatsDeleted,
    messagesDeleted: totalMessagesDeleted,
  });

  return {
    orgsProcessed: orgIds.length,
    chatsDeleted: totalChatsDeleted,
    messagesDeleted: totalMessagesDeleted,
  };
}
