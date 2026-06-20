import { Env } from "../types/env";

export async function saveBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  await env.MESSAGES_DB.put(`bot:${orgId}`, botToken);
  await env.MESSAGES_DB.put(`bot_token_index:${botToken}`, orgId);
}

export async function getBotToken(env: Env, orgId: string): Promise<string> {
  const token = await env.MESSAGES_DB.get(`bot:${orgId}`);
  return token ?? env.TELEGRAM_TOKEN;
}

export async function getOrgIdByToken(env: Env, botToken: string): Promise<string | null> {
  const orgId = await env.MESSAGES_DB.get(`bot_token_index:${botToken}`);
  return orgId && orgId.length > 0 ? orgId : null;
}

export async function deleteBotToken(env: Env, orgId: string, botToken: string): Promise<void> {
  await Promise.all([
    env.MESSAGES_DB.delete(`bot:${orgId}`),
    env.MESSAGES_DB.delete(`bot_token_index:${botToken}`),
  ]);
}
