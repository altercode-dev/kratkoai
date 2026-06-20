import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { saveBotToken, getBotToken, deleteBotToken } from "../services/bot";
import { getBotInfo, setWebhook, deleteWebhook } from "../services/telegram";
import { resolvePublicBaseUrl } from "../utils/helpers";

const bot = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

bot.get("/status", async (c) => {
  const auth = c.get("auth");
  const botToken = await c.env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  if (!botToken) return c.json({ connected: false });

  const checkData = await getBotInfo(botToken);
  if (!checkData.ok) return c.json({ connected: false });

  return c.json({ connected: true, bot: checkData.result, orgId: auth.orgId });
});

bot.post("/connect", async (c) => {
  const auth = c.get("auth");

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: "Invalid JSON" }, 400);
  }

  if (!body || typeof body !== "object") return c.json({ error: "botToken обязателен" }, 400);
  const b = body as Record<string, unknown>;
  if (typeof b.botToken !== "string" || b.botToken.length === 0) {
    return c.json({ error: "botToken обязателен" }, 400);
  }

  const botToken = b.botToken;
  const customWebhookUrl = typeof b.webhookUrl === "string" ? b.webhookUrl.trim() : "";

  const checkData = await getBotInfo(botToken);
  if (!checkData.ok || !checkData.result) {
    return c.json({ error: "Неверный токен бота" }, 400);
  }

  const existingOwner = await c.env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  if (existingOwner && existingOwner !== auth.orgId) {
    return c.json(
      {
        error: `Этот botToken уже привязан к другой команде (${existingOwner}). Сначала отключите его там или используйте отдельный токен.`,
        ownerOrgId: existingOwner,
        connectedBot: checkData.result,
      },
      409,
    );
  }

  const webhookBase = resolvePublicBaseUrl(c.req.raw, c.env);
  const fallbackWebhookUrl = `${webhookBase}/api/webhook?token=${encodeURIComponent(botToken)}`;
  const webhookUrl = customWebhookUrl || fallbackWebhookUrl;

  await saveBotToken(c.env, auth.orgId, botToken);

  const whData = await setWebhook(botToken, webhookUrl);
  if (!whData.ok) {
    if (!existingOwner) {
      await deleteBotToken(c.env, auth.orgId, botToken).catch((err) =>
        console.error("[bot] rollback after setWebhook failure failed", err)
      );
    }
    return c.json(
      { error: "Не удалось установить webhook: " + (whData.description ?? "unknown"), webhookUrl },
      502,
    );
  }

  console.log(`[bot] Connected org=${auth.orgId} bot=@${checkData.result.username ?? "?"}`);
  return c.json({ ok: true, bot: checkData.result, webhookUrl });
});

bot.post("/disconnect", async (c) => {
  const auth = c.get("auth");
  const botToken = await c.env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  if (!botToken) return c.json({ error: "Бот не подключён" }, 404);

  const owner = await c.env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  if (owner && owner !== auth.orgId) {
    return c.json({ error: "Этот токен привязан к другой команде", ownerOrgId: owner }, 409);
  }

  await deleteWebhook(botToken);
  await deleteBotToken(c.env, auth.orgId, botToken);

  console.log(`[bot] Disconnected org=${auth.orgId}`);
  return c.json({ ok: true });
});

export default bot;
