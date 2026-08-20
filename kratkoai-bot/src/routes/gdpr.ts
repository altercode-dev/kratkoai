import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { D1GdprRepository, GdprExportData, GdprDeletionSummary } from "../adapters/cloudflare/d1-gdpr-repository";
import { D1BotRepository } from "../adapters/cloudflare/d1-bot-repository";
import { deleteWebhook } from "../services/telegram";

const gdpr = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

function getAuth(c: any): AuthContext {
  return c.get("auth");
}

// GET /api/gdpr/export
// Exports all data for the authenticated user's org as a JSON download
gdpr.get("/export", async (c) => {
  const auth = getAuth(c);

  try {
    const gdprDB = new D1GdprRepository(c.env.DB);

    const [chats, messages, settings, knowledgeBase, bot] = await Promise.all([
      gdprDB.exportChats(auth.orgId),
      gdprDB.exportMessages(auth.orgId),
      gdprDB.exportSettings(auth.orgId),
      gdprDB.exportKnowledgeBase(auth.orgId),
      gdprDB.exportBotInfo(auth.orgId),
    ]);

    const exportData: GdprExportData = {
      exportedAt: new Date().toISOString(),
      orgId: auth.orgId,
      chats,
      messages,
      settings,
      knowledgeBase,
      bot,
    };

    const filename = `kratkoai-export-${auth.orgId}-${Date.now()}.json`;

    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("[gdpr/export] Failed:", error);
    return c.json({ error: "Failed to export data" }, 500);
  }
});

// DELETE /api/gdpr/delete
// Deletes ALL data for the authenticated user's org
gdpr.delete("/delete", async (c) => {
  const auth = getAuth(c);

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" || (body as Record<string, unknown>).confirm !== true) {
    return c.json({ error: "Confirmation required. Send { \"confirm\": true }" }, 400);
  }

  try {
    const gdprDB = new D1GdprRepository(c.env.DB);

    let botToken: string | null = null;
    if (c.env.DB) {
      const botDB = new D1BotRepository(c.env.DB);
      botToken = await botDB.getBotToken(auth.orgId);
    }
    if (!botToken) {
      botToken = await c.env.MESSAGES_DB.get(`bot:${auth.orgId}`);
    }

    if (botToken) {
      try {
        await deleteWebhook(botToken);
      } catch (err) {
        console.error("[gdpr/delete] Failed to disconnect webhook:", err);
      }
    }

    const [messagesDeleted, chatsDeleted, knowledgeBaseDeleted, botTokenDeleted, settingsDeleted] = await Promise.all([
      gdprDB.deleteMessages(auth.orgId),
      gdprDB.deleteChats(auth.orgId),
      gdprDB.deleteKnowledgeBase(auth.orgId),
      gdprDB.deleteBotToken(auth.orgId),
      gdprDB.deleteSettings(auth.orgId),
    ]);

    let kvEntriesDeleted = 0;
    const kvKeys = [
      `bot:${auth.orgId}`,
      `__knowledge__:${auth.orgId}`,
      `__knowledge_updated__:${auth.orgId}`,
      `__index__:${auth.orgId}`,
      `__last_update__:${auth.orgId}`,
    ];

    if (botToken) {
      kvKeys.push(`bot_token_index:${botToken}`);
    }

    await Promise.all(kvKeys.map((key) => c.env.MESSAGES_DB.delete(key)));
    kvEntriesDeleted = kvKeys.length;

    const summary: GdprDeletionSummary = {
      messagesDeleted,
      chatsDeleted,
      knowledgeBaseDeleted,
      botTokenDeleted,
      settingsDeleted,
      kvEntriesDeleted,
    };

    console.log(`[gdpr/delete] Completed for org=${auth.orgId}:`, summary);
    return c.json({ ok: true, deleted: summary });
  } catch (error) {
    console.error("[gdpr/delete] Failed:", error);
    return c.json({ error: "Failed to delete data" }, 500);
  }
});

export default gdpr;
