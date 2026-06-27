import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import { saveBotToken, getBotToken, getOrgIdByToken, deleteBotToken } from '../src/services/bot';

describe('Bot Service', () => {
	beforeEach(async () => {
		const list = await env.MESSAGES_DB.list();
		for (const key of list.keys) {
			await env.MESSAGES_DB.delete(key.name);
		}
		env.ENCRYPTION_KEY = undefined;
	});

	describe('without encryption', () => {
		it('saves and retrieves bot token', async () => {
			await saveBotToken(env, 'org1', 'bot-token-123');
			const retrieved = await getBotToken(env, 'org1');
			expect(retrieved).toBe('bot-token-123');
		});

		it('returns default TELEGRAM_TOKEN when not set', async () => {
			env.TELEGRAM_TOKEN = 'default-tg-token';
			const retrieved = await getBotToken(env, 'nonexistent-org');
			expect(retrieved).toBe('default-tg-token');
		});

		it('looks up org by token hash', async () => {
			await saveBotToken(env, 'org1', 'my-bot-token');
			const orgId = await getOrgIdByToken(env, 'my-bot-token');
			expect(orgId).toBe('org1');
		});

		it('returns null for unknown token', async () => {
			const orgId = await getOrgIdByToken(env, 'unknown-token');
			expect(orgId).toBeNull();
		});

		it('deletes bot token', async () => {
			await saveBotToken(env, 'org1', 'token-to-delete');
			expect(await getBotToken(env, 'org1')).toBe('token-to-delete');

			await deleteBotToken(env, 'org1', 'token-to-delete');
			env.TELEGRAM_TOKEN = 'fallback';
			expect(await getBotToken(env, 'org1')).toBe('fallback');
		});

		it('overwrites existing token on save', async () => {
			await saveBotToken(env, 'org1', 'old-token');
			await saveBotToken(env, 'org1', 'new-token');
			const retrieved = await getBotToken(env, 'org1');
			expect(retrieved).toBe('new-token');
		});
	});

	describe('with encryption', () => {
		it('saves encrypted and retrieves decrypted token', async () => {
			env.ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';
			try {
				await saveBotToken(env, 'org1', 'bot-token-123');
				const retrieved = await getBotToken(env, 'org1');
				expect(retrieved).toBe('bot-token-123');
			} finally {
				env.ENCRYPTION_KEY = undefined;
			}
		});

		it('encrypted value differs from plaintext', async () => {
			env.ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';
			try {
				await saveBotToken(env, 'org1', 'secret-token');
				const raw = await env.MESSAGES_DB.get('bot:org1');
				expect(raw).not.toBe('secret-token');
			} finally {
				env.ENCRYPTION_KEY = undefined;
			}
		});

		it('looks up org by token hash with encryption', async () => {
			env.ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';
			try {
				await saveBotToken(env, 'org1', 'encrypted-token');
				const orgId = await getOrgIdByToken(env, 'encrypted-token');
				expect(orgId).toBe('org1');
			} finally {
				env.ENCRYPTION_KEY = undefined;
			}
		});

		it('deletes encrypted token', async () => {
			env.ENCRYPTION_KEY = 'test-encryption-key-32-chars!!';
			try {
				await saveBotToken(env, 'org1', 'token-to-delete');
				await deleteBotToken(env, 'org1', 'token-to-delete');
				env.TELEGRAM_TOKEN = 'fallback';
				const retrieved = await getBotToken(env, 'org1');
				expect(retrieved).toBe('fallback');
			} finally {
				env.ENCRYPTION_KEY = undefined;
			}
		});
	});
});
