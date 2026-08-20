import type { CachePort } from "../ports";
import { encrypt, decrypt, hashToken } from "../utils/crypto";

function tokenKey(orgId: string): string {
  return `bot:${orgId}`;
}

async function tokenIndexKey(botToken: string): Promise<string> {
  return `bot_token_index:${await hashToken(botToken)}`;
}

export async function saveBotToken(
  cache: CachePort,
  orgId: string,
  botToken: string,
  encryptionKey?: string,
): Promise<void> {
  const tokenToStore = encryptionKey ? await encrypt(botToken, encryptionKey) : botToken;
  await Promise.all([
    cache.put(tokenKey(orgId), tokenToStore),
    cache.put(await tokenIndexKey(botToken), orgId),
  ]);
}

export async function getBotToken(
  cache: CachePort,
  orgId: string,
  fallbackToken: string,
  encryptionKey?: string,
): Promise<string> {
  const stored = await cache.get(tokenKey(orgId));
  if (!stored) return fallbackToken;
  if (encryptionKey) {
    try {
      return await decrypt(stored, encryptionKey);
    } catch {
      // Token was stored before encryption was enabled.
      return stored;
    }
  }
  return stored;
}

export async function getOrgIdByToken(
  cache: CachePort,
  botToken: string,
): Promise<string | null> {
  const orgId = await cache.get(await tokenIndexKey(botToken));
  return orgId && orgId.length > 0 ? orgId : null;
}

export async function deleteBotToken(
  cache: CachePort,
  orgId: string,
  botToken: string,
): Promise<void> {
  await Promise.all([
    cache.delete(tokenKey(orgId)),
    cache.delete(await tokenIndexKey(botToken)),
  ]);
}
