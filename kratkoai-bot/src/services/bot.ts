import { Env } from "../types/env";
import { encrypt, decrypt, hashToken } from "../utils/crypto";

export async function saveBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  const tokenToStore = env.ENCRYPTION_KEY ? await encrypt(botToken, env.ENCRYPTION_KEY) : botToken;
  const indexKey = `bot_token_index:${await hashToken(botToken)}`;
  await Promise.all([
    env.MESSAGES_DB.put(`bot:${orgId}`, tokenToStore),
    env.MESSAGES_DB.put(indexKey, orgId),
  ]);
}

export async function getBotToken(env: Env, orgId: string): Promise<string> {
  const stored = await env.MESSAGES_DB.get(`bot:${orgId}`);
  if (!stored) return env.TELEGRAM_TOKEN;
  if (env.ENCRYPTION_KEY) {
    try {
      return await decrypt(stored, env.ENCRYPTION_KEY);
    } catch {
      return stored;
    }
  }
  return stored;
}

export async function getOrgIdByToken(env: Env, botToken: string): Promise<string | null> {
  const hashedKey = `bot_token_index:${await hashToken(botToken)}`;
  const orgId = await env.MESSAGES_DB.get(hashedKey);
  return orgId && orgId.length > 0 ? orgId : null;
}

export async function deleteBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  const hashedKey = `bot_token_index:${await hashToken(botToken)}`;
  await Promise.all([
    env.MESSAGES_DB.delete(`bot:${orgId}`),
    env.MESSAGES_DB.delete(hashedKey),
  ]);
}
