import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { saveBotToken, deleteBotToken, getOrgIdByToken } from "../services/bot";
import { getBotInfo, setWebhook, deleteWebhook } from "../services/telegram";
import { resolvePublicBaseUrl } from "../utils/helpers";
import type { Container } from "../container";

const bot = new Hono<AppEnv>();

/** Bot token for an org: D1 mirror first, cache second. */
async function findBotToken(svc: Container, orgId: string): Promise<string | null> {
  if (svc.bots) {
    const fromDb = await svc.bots.getBotToken(orgId);
    if (fromDb) return fromDb;
  }
  return svc.cache.get(`bot:${orgId}`);
}

/** Which org owns a token, if any. */
async function findOwner(svc: Container, botToken: string): Promise<string | null> {
  if (svc.bots) {
    const fromDb = await svc.bots.getOrgByToken(botToken);
    if (fromDb) return fromDb;
  }
  return getOrgIdByToken(svc.cache, botToken);
}

bot.get("/status", async (c) => {
  const auth = c.get("auth");
  const botToken = await findBotToken(c.get("services"), auth.orgId);
  if (!botToken) return c.json({ connected: false });

  const checkData = await getBotInfo(botToken);
  if (!checkData.ok) return c.json({ connected: false });

  return c.json({ connected: true, bot: checkData.result, orgId: auth.orgId });
});

bot.post("/connect", async (c) => {
  const auth = c.get("auth");
  const svc = c.get("services");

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

  const existingOwner = await findOwner(svc, botToken);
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

  const webhookBase = resolvePublicBaseUrl(c.req.raw, svc.config);
  const webhookUrl = customWebhookUrl || `${webhookBase}/api/webhook`;
  const webhookSecret = crypto.randomUUID();

  await Promise.all([
    saveBotToken(svc.cache, auth.orgId, botToken, svc.config.encryptionKey),
    svc.bots ? svc.bots.save(auth.orgId, botToken, checkData.result.username ?? "") : Promise.resolve(),
    svc.cache.put(`webhook_secret:${webhookSecret}`, auth.orgId),
    svc.cache.put(`bot_webhook_secret:${auth.orgId}`, webhookSecret),
  ]);

  const whData = await setWebhook(botToken, webhookUrl, webhookSecret);
  if (!whData.ok) {
    if (!existingOwner) {
      await Promise.all([
        deleteBotToken(svc.cache, auth.orgId, botToken).catch(() => {}),
        svc.bots ? svc.bots.delete(auth.orgId).catch(() => {}) : Promise.resolve(),
        svc.cache.delete(`webhook_secret:${webhookSecret}`).catch(() => {}),
        svc.cache.delete(`bot_webhook_secret:${auth.orgId}`).catch(() => {}),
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
  const svc = c.get("services");

  const botToken = await findBotToken(svc, auth.orgId);
  if (!botToken) return c.json({ error: "Бот не подключён" }, 404);

  const owner = await findOwner(svc, botToken);
  if (owner && owner !== auth.orgId) {
    return c.json({ error: "Этот токен привязан к другой команде", ownerOrgId: owner }, 409);
  }

  await deleteWebhook(botToken);

  const webhookSecret = await svc.cache.get(`bot_webhook_secret:${auth.orgId}`);

  await Promise.all([
    deleteBotToken(svc.cache, auth.orgId, botToken),
    svc.bots ? svc.bots.delete(auth.orgId).catch(() => {}) : Promise.resolve(),
    webhookSecret ? svc.cache.delete(`webhook_secret:${webhookSecret}`).catch(() => {}) : Promise.resolve(),
    svc.cache.delete(`bot_webhook_secret:${auth.orgId}`).catch(() => {}),
  ]);

  console.log(`[bot] Disconnected org=${auth.orgId}`);
  return c.json({ ok: true });
});

export default bot;
