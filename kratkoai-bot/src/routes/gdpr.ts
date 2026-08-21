import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import type { GdprExportData, GdprDeletionSummary } from "../ports";
import { deleteWebhook } from "../services/telegram";

const gdpr = new Hono<AppEnv>();

// GET /api/gdpr/export
// Exports all data for the authenticated user's org as a JSON download
gdpr.get("/export", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").gdpr;

  if (!repo) return c.json({ error: "Failed to export data" }, 500);

  try {
    const [chats, messages, settings, knowledgeBase, bot] = await Promise.all([
      repo.exportChats(auth.orgId),
      repo.exportMessages(auth.orgId),
      repo.exportSettings(auth.orgId),
      repo.exportKnowledgeBase(auth.orgId),
      repo.exportBotInfo(auth.orgId),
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
    c.get("logger").error("GDPR export failed", { error: String(error), orgId: auth.orgId });
    return c.json({ error: "Failed to export data" }, 500);
  }
});

// DELETE /api/gdpr/delete
// Deletes ALL data for the authenticated user's org
gdpr.delete("/delete", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object" || (body as Record<string, unknown>).confirm !== true) {
    return c.json({ error: "Confirmation required. Send { \"confirm\": true }" }, 400);
  }

  if (!svc.gdpr) return c.json({ error: "Failed to delete data" }, 500);

  try {
    let botToken: string | null = null;
    if (svc.bots) {
      botToken = await svc.bots.getBotToken(auth.orgId);
    }
    if (!botToken) {
      botToken = await svc.cache.get(`bot:${auth.orgId}`);
    }

    if (botToken) {
      try {
        await deleteWebhook(botToken);
      } catch (err) {
        c.get("logger").error("GDPR delete: webhook disconnect failed", { error: String(err) });
      }
    }

    const [messagesDeleted, chatsDeleted, knowledgeBaseDeleted, botTokenDeleted, settingsDeleted] =
      await Promise.all([
        svc.gdpr.deleteMessages(auth.orgId),
        svc.gdpr.deleteChats(auth.orgId),
        svc.gdpr.deleteKnowledgeBase(auth.orgId),
        svc.gdpr.deleteBotToken(auth.orgId),
        svc.gdpr.deleteSettings(auth.orgId),
      ]);

    const cacheKeys = [
      `bot:${auth.orgId}`,
      `__knowledge__:${auth.orgId}`,
      `__knowledge_updated__:${auth.orgId}`,
      `__index__:${auth.orgId}`,
      `__last_update__:${auth.orgId}`,
    ];

    if (botToken) {
      cacheKeys.push(`bot_token_index:${botToken}`);
    }

    await Promise.all(cacheKeys.map((key) => svc.cache.delete(key)));

    // Embeddings are personal data too: chunks of the knowledge base and, via
    // RAG, of customer conversations. Vectorize has no delete-by-filter and
    // throws here, so on Cloudflare this reports false rather than pretending
    // the erasure was complete. Qdrant filters deletes natively.
    let vectorsDeleted = false;
    if (svc.vectors) {
      try {
        await svc.vectors.deleteByOrg(auth.orgId);
        vectorsDeleted = true;
      } catch (err) {
        c.get("logger").error("GDPR delete: vector erasure failed", {
          error: String(err),
          orgId: auth.orgId,
        });
      }
    }

    const summary: GdprDeletionSummary = {
      messagesDeleted,
      chatsDeleted,
      knowledgeBaseDeleted,
      botTokenDeleted,
      settingsDeleted,
      kvEntriesDeleted: cacheKeys.length,
      vectorsDeleted,
    };

    console.log(`[gdpr/delete] Completed for org=${auth.orgId}:`, summary);
    return c.json({ ok: true, deleted: summary });
  } catch (error) {
    c.get("logger").error("GDPR delete failed", { error: String(error), orgId: auth.orgId });
    return c.json({ error: "Failed to delete data" }, 500);
  }
});

export default gdpr;
