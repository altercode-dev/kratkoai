import { Env } from "../types/env";
import { D1GdprRepository } from "../adapters/cloudflare/d1-gdpr-repository";

const DEFAULT_RETENTION_DAYS = 90;
const RETENTION_STATUSES = ["resolved", "closed"];

export async function runRetention(env: Env): Promise<{
  orgsProcessed: number;
  chatsDeleted: number;
  messagesDeleted: number;
}> {
  if (!env.DB) {
    console.log("[retention] D1 not available, skipping");
    return { orgsProcessed: 0, chatsDeleted: 0, messagesDeleted: 0 };
  }

  const gdprDB = new D1GdprRepository(env.DB);

  const { results } = await env.DB.prepare(
    "SELECT DISTINCT org_id FROM chats WHERE status IN (?, ?)"
  ).bind(...RETENTION_STATUSES).all();

  let totalChatsDeleted = 0;
  let totalMessagesDeleted = 0;

  for (const row of results) {
    const orgId = String((row as Record<string, unknown>).org_id);

    let retentionDays = DEFAULT_RETENTION_DAYS;
    try {
      const settingsRow = await env.DB.prepare(
        "SELECT settings FROM organization_settings WHERE org_id = ?"
      ).bind(orgId).first();

      if (settingsRow) {
        const r = settingsRow as Record<string, unknown>;
        const settings = typeof r.settings === "string" ? JSON.parse(r.settings) : r.settings;
        if (settings && typeof settings.retention_days === "number" && settings.retention_days > 0) {
          retentionDays = settings.retention_days;
        }
      }
    } catch {
      // Use default
    }

    const staleChatIds = await gdprDB.getStaleChats(retentionDays, RETENTION_STATUSES);
    if (staleChatIds.length === 0) continue;

    const messagesDeleted = await gdprDB.deleteMessagesByChatIds(staleChatIds);
    const chatsDeleted = await gdprDB.deleteChatsByIds(staleChatIds);

    for (const chatId of staleChatIds) {
      await env.MESSAGES_DB.delete(`chat:${orgId}:${chatId}`).catch(() => {});
    }

    totalChatsDeleted += chatsDeleted;
    totalMessagesDeleted += messagesDeleted;

    console.log(`[retention] org=${orgId} deleted ${chatsDeleted} chats, ${messagesDeleted} messages (retention=${retentionDays}d)`);
  }

  console.log(`[retention] Done: ${results.length} orgs, ${totalChatsDeleted} chats, ${totalMessagesDeleted} messages deleted`);
  return {
    orgsProcessed: results.length,
    chatsDeleted: totalChatsDeleted,
    messagesDeleted: totalMessagesDeleted,
  };
}
