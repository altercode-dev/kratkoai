import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import { saveBotToken, getBotToken, getOrgIdByToken, deleteBotToken } from '../src/services/bot';
import { KvCache } from '../src/adapters/cloudflare/kv-cache';

const ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';
const FALLBACK_TOKEN = 'default-tg-token';

describe('Bot Service', () => {
	let cache: KvCache;

	beforeEach(async () => {
		const list = await env.MESSAGES_DB.list();
		for (const key of list.keys) {
			await env.MESSAGES_DB.delete(key.name);
		}
		cache = new KvCache(env.MESSAGES_DB);
	});

	describe('without encryption', () => {
		it('saves and retrieves bot token', async () => {
			await saveBotToken(cache, 'org1', 'bot-token-123');
			const retrieved = await getBotToken(cache, 'org1', FALLBACK_TOKEN);
			expect(retrieved).toBe('bot-token-123');
		});

		it('returns the fallback token when none is stored', async () => {
			const retrieved = await getBotToken(cache, 'nonexistent-org', FALLBACK_TOKEN);
			expect(retrieved).toBe(FALLBACK_TOKEN);
		});

		it('looks up org by token hash', async () => {
			await saveBotToken(cache, 'org1', 'my-bot-token');
			const orgId = await getOrgIdByToken(cache, 'my-bot-token');
			expect(orgId).toBe('org1');
		});

		it('returns null for unknown token', async () => {
			const orgId = await getOrgIdByToken(cache, 'unknown-token');
			expect(orgId).toBeNull();
		});

		it('deletes bot token', async () => {
			await saveBotToken(cache, 'org1', 'token-to-delete');
			expect(await getBotToken(cache, 'org1', FALLBACK_TOKEN)).toBe('token-to-delete');

			await deleteBotToken(cache, 'org1', 'token-to-delete');
			expect(await getBotToken(cache, 'org1', 'fallback')).toBe('fallback');
		});

		it('overwrites existing token on save', async () => {
			await saveBotToken(cache, 'org1', 'old-token');
			await saveBotToken(cache, 'org1', 'new-token');
			const retrieved = await getBotToken(cache, 'org1', FALLBACK_TOKEN);
			expect(retrieved).toBe('new-token');
		});
	});

	describe('with encryption', () => {
		it('saves encrypted and retrieves decrypted token', async () => {
			await saveBotToken(cache, 'org1', 'bot-token-123', ENCRYPTION_KEY);
			const retrieved = await getBotToken(cache, 'org1', FALLBACK_TOKEN, ENCRYPTION_KEY);
			expect(retrieved).toBe('bot-token-123');
		});

		it('encrypted value differs from plaintext', async () => {
			await saveBotToken(cache, 'org1', 'secret-token', ENCRYPTION_KEY);
			const raw = await env.MESSAGES_DB.get('bot:org1');
			expect(raw).not.toBe('secret-token');
		});

		it('looks up org by token hash with encryption', async () => {
			await saveBotToken(cache, 'org1', 'encrypted-token', ENCRYPTION_KEY);
			const orgId = await getOrgIdByToken(cache, 'encrypted-token');
			expect(orgId).toBe('org1');
		});

		it('deletes encrypted token', async () => {
			await saveBotToken(cache, 'org1', 'token-to-delete', ENCRYPTION_KEY);
			await deleteBotToken(cache, 'org1', 'token-to-delete');
			const retrieved = await getBotToken(cache, 'org1', 'fallback', ENCRYPTION_KEY);
			expect(retrieved).toBe('fallback');
		});

		it('falls back to the stored value when it predates encryption', async () => {
			await saveBotToken(cache, 'org1', 'plaintext-token');
			const retrieved = await getBotToken(cache, 'org1', FALLBACK_TOKEN, ENCRYPTION_KEY);
			expect(retrieved).toBe('plaintext-token');
		});
	});
});
