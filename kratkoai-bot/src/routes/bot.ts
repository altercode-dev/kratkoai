import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { saveBotToken, getBotToken, deleteBotToken, getOrgIdByToken } from "../services/bot";
import { getBotInfo, setWebhook, deleteWebhook } from "../services/telegram";
import { resolvePublicBaseUrl } from "../utils/helpers";
import { D1BotRepository } from "../adapters/cloudflare/d1-bot-repository";
import { hashToken } from "../utils/crypto";

const bot = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

bot.get("/status", async (c) => {
  const auth = c.get("auth");

  let botToken: string | null = null;
  if (c.env.DB) {
    const botDB = new D1BotRepository(c.env.DB);
    botToken = await botDB.getBotToken(auth.orgId);
  }
  if (!botToken) {
    botToken = await c.env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  }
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

  // D1-first ownership check
  let existingOwner: string | null = null;
  if (c.env.DB) {
    const botDB = new D1BotRepository(c.env.DB);
    existingOwner = await botDB.getOrgByToken(botToken);
  }
  if (!existingOwner) {
    existingOwner = await getOrgIdByToken(c.env, botToken);
  }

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
  const webhookUrl = customWebhookUrl || `${webhookBase}/api/webhook`;

  const webhookSecret = crypto.randomUUID();

  await Promise.all([
    saveBotToken(c.env, auth.orgId, botToken),
    c.env.DB ? new D1BotRepository(c.env.DB).save(auth.orgId, botToken, checkData.result.username ?? "") : Promise.resolve(),
    c.env.MESSAGES_DB.put(`webhook_secret:${webhookSecret}`, auth.orgId),
    c.env.MESSAGES_DB.put(`bot_webhook_secret:${auth.orgId}`, webhookSecret),
  ]);

  const whData = await setWebhook(botToken, webhookUrl, webhookSecret);
  if (!whData.ok) {
    if (!existingOwner) {
      await Promise.all([
        deleteBotToken(c.env, auth.orgId, botToken).catch(() => {}),
        c.env.DB ? new D1BotRepository(c.env.DB).delete(auth.orgId).catch(() => {}) : Promise.resolve(),
        c.env.MESSAGES_DB.delete(`webhook_secret:${webhookSecret}`).catch(() => {}),
        c.env.MESSAGES_DB.delete(`bot_webhook_secret:${auth.orgId}`).catch(() => {}),
      ]);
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

  let botToken: string | null = null;
  if (c.env.DB) {
    const botDB = new D1BotRepository(c.env.DB);
    botToken = await botDB.getBotToken(auth.orgId);
  }
  if (!botToken) {
    botToken = await c.env.MESSAGES_DB.get(`bot:${auth.orgId}`);
  }
  if (!botToken) return c.json({ error: "Бот не подключён" }, 404);

  // Ownership check
  let owner: string | null = null;
  if (c.env.DB) {
    const botDB = new D1BotRepository(c.env.DB);
    owner = await botDB.getOrgByToken(botToken);
  }
  if (!owner) {
    owner = await getOrgIdByToken(c.env, botToken);
  }
  if (owner && owner !== auth.orgId) {
    return c.json({ error: "Этот токен привязан к другой команде", ownerOrgId: owner }, 409);
  }

  await deleteWebhook(botToken);

  const webhookSecret = await c.env.MESSAGES_DB.get(`bot_webhook_secret:${auth.orgId}`);

  await Promise.all([
    deleteBotToken(c.env, auth.orgId, botToken),
    c.env.DB ? new D1BotRepository(c.env.DB).delete(auth.orgId).catch(() => {}) : Promise.resolve(),
    webhookSecret ? c.env.MESSAGES_DB.delete(`webhook_secret:${webhookSecret}`).catch(() => {}) : Promise.resolve(),
    c.env.MESSAGES_DB.delete(`bot_webhook_secret:${auth.orgId}`).catch(() => {}),
  ]);

  console.log(`[bot] Disconnected org=${auth.orgId}`);
  return c.json({ ok: true });
});

export default bot;
