import { env } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import {
	getChat,
	saveChat,
	ensureChatIndex,
	listChats,
	loadOwnedChat,
	latestUserMessage,
	responseTimeMs,
	getLastUpdate,
	bumpLastUpdate,
} from '../src/services/chats';
import { KvCache } from '../src/adapters/cloudflare/kv-cache';
import type { Chat, AuthContext, ChatMessage } from '../src/types/env';

describe('Chat Service', () => {
	const TEST_ORG = 'org_test123';
	let cache: KvCache;

	function makeChat(overrides?: Partial<Chat>): Chat {
		return {
			id: '123',
			chatId: 123,
			orgId: TEST_ORG,
			senderName: 'Test User',
			senderUsername: 'testuser',
			status: 'new',
			priority: 'P2',
			category: 'Other',
			messages: [],
			createdAt: Date.now(),
			updatedAt: Date.now(),
			slaMinutes: 120,
			...overrides,
		};
	}

	beforeEach(async () => {
		const list = await env.MESSAGES_DB.list();
		for (const key of list.keys) {
			await env.MESSAGES_DB.delete(key.name);
		}
		cache = new KvCache(env.MESSAGES_DB);
	});

	describe('getChat / saveChat', () => {
		it('returns null for non-existent chat', async () => {
			const result = await getChat(cache, TEST_ORG, 999);
			expect(result).toBeNull();
		});

		it('saves and retrieves a chat', async () => {
			const chat = makeChat();
			await saveChat(cache, chat);
			const retrieved = await getChat(cache, TEST_ORG, 123);
			expect(retrieved).not.toBeNull();
			expect(retrieved!.chatId).toBe(123);
			expect(retrieved!.orgId).toBe(TEST_ORG);
			expect(retrieved!.senderName).toBe('Test User');
		});

		it('increments version on save', async () => {
			const chat = makeChat({ version: 0 });
			await saveChat(cache, chat);
			const first = await getChat(cache, TEST_ORG, 123);
			expect(first!.version).toBe(1);

			await saveChat(cache, first!);
			const second = await getChat(cache, TEST_ORG, 123);
			expect(second!.version).toBe(2);
		});

		it('starts version at 1 when undefined', async () => {
			const chat = makeChat();
			expect(chat.version).toBeUndefined();
			await saveChat(cache, chat);
			const retrieved = await getChat(cache, TEST_ORG, 123);
			expect(retrieved!.version).toBe(1);
		});

		it('overwrites existing chat on save', async () => {
			const chat = makeChat({ senderName: 'Original' });
			await saveChat(cache, chat);
			const updated = makeChat({ senderName: 'Updated' });
			await saveChat(cache, updated);
			const retrieved = await getChat(cache, TEST_ORG, 123);
			expect(retrieved!.senderName).toBe('Updated');
		});
	});

	describe('ensureChatIndex', () => {
		it('adds chat ID to index', async () => {
			await ensureChatIndex(cache, TEST_ORG, 456);
			const chats = await listChats(cache, TEST_ORG);
			expect(chats).toHaveLength(0);
			const list = await env.MESSAGES_DB.list();
			const indexKey = list.keys.find((k) => k.name.includes('__index__'));
			expect(indexKey).toBeDefined();
		});

		it('does not duplicate existing ID', async () => {
			await ensureChatIndex(cache, TEST_ORG, 456);
			await ensureChatIndex(cache, TEST_ORG, 456);
			await ensureChatIndex(cache, TEST_ORG, 456);
			const list = await env.MESSAGES_DB.list();
			const indexRaw = await env.MESSAGES_DB.get(`__index__:${TEST_ORG}`);
			const index = JSON.parse(indexRaw!);
			const count = index.ids.filter((id: string) => id === '456').length;
			expect(count).toBe(1);
		});

		it('respects MAX_CHATS limit by evicting oldest', async () => {
			const ids = Array.from({ length: 500 }, (_, i) => String(i));
			await env.MESSAGES_DB.put(`__index__:${TEST_ORG}`, JSON.stringify({ ids, counter: 500 }));
			await ensureChatIndex(cache, TEST_ORG, 999);
			const indexRaw = await env.MESSAGES_DB.get(`__index__:${TEST_ORG}`);
			const index = JSON.parse(indexRaw!);
			expect(index.ids).toHaveLength(500);
			expect(index.ids[0]).toBe('1');
			expect(index.ids[499]).toBe('999');
		});
	});

	describe('listChats', () => {
		it('returns empty array when no chats', async () => {
			const chats = await listChats(cache, TEST_ORG);
			expect(chats).toEqual([]);
		});

		it('returns chats sorted by updatedAt desc', async () => {
			const now = Date.now();
			const chat1 = makeChat({ chatId: 1, id: '1', updatedAt: now - 1000 });
			const chat2 = makeChat({ chatId: 2, id: '2', updatedAt: now });
			const chat3 = makeChat({ chatId: 3, id: '3', updatedAt: now - 500 });

			await saveChat(cache, chat1);
			await saveChat(cache, chat2);
			await saveChat(cache, chat3);
			await ensureChatIndex(cache, TEST_ORG, 1);
			await ensureChatIndex(cache, TEST_ORG, 2);
			await ensureChatIndex(cache, TEST_ORG, 3);

			const chats = await listChats(cache, TEST_ORG);
			expect(chats).toHaveLength(3);
			expect(chats[0].chatId).toBe(2);
			expect(chats[1].chatId).toBe(3);
			expect(chats[2].chatId).toBe(1);
		});

		it('filters out chats with mismatched orgId', async () => {
			const chat = makeChat({ chatId: 1, id: '1', orgId: 'other_org' });
			await saveChat(cache, chat);
			await ensureChatIndex(cache, TEST_ORG, 1);
			const chats = await listChats(cache, TEST_ORG);
			expect(chats).toHaveLength(0);
		});
	});

	describe('loadOwnedChat', () => {
		const auth: AuthContext = { userId: 'user1', orgId: TEST_ORG };

		it('returns chat when owner matches', async () => {
			const chat = makeChat();
			await saveChat(cache, chat);
			const result = await loadOwnedChat(cache, auth, 123);
			expect(result).not.toHaveProperty('error');
			expect((result as Chat).chatId).toBe(123);
		});

		it('returns error when chat not found', async () => {
			const result = await loadOwnedChat(cache, auth, 999);
			expect(result).toHaveProperty('error');
			const err = result as { error: Response };
			expect(err.error.status).toBe(404);
		});

		it('returns error for invalid chatId', async () => {
			const result = await loadOwnedChat(cache, auth, 'not-a-number');
			expect(result).toHaveProperty('error');
			const err = result as { error: Response };
			expect(err.error.status).toBe(400);
		});

		it('returns error when orgId does not match', async () => {
			const chat = makeChat({ orgId: 'different_org' });
			await saveChat(cache, chat);
			const result = await loadOwnedChat(cache, auth, 123);
			expect(result).toHaveProperty('error');
			const err = result as { error: Response };
			expect(err.error.status).toBe(404);
		});

		it('accepts numeric chatId as number', async () => {
			const chat = makeChat();
			await saveChat(cache, chat);
			const result = await loadOwnedChat(cache, auth, 123);
			expect(result).not.toHaveProperty('error');
		});

		it('accepts string chatId', async () => {
			const chat = makeChat();
			await saveChat(cache, chat);
			const result = await loadOwnedChat(cache, auth, '123');
			expect(result).not.toHaveProperty('error');
		});
	});

	describe('latestUserMessage', () => {
		it('returns null for empty messages', () => {
			const chat = makeChat({ messages: [] });
			expect(latestUserMessage(chat)).toBeNull();
		});

		it('returns null when no user messages', () => {
			const chat = makeChat({
				messages: [
					{ role: 'manager', text: 'Hello', timestamp: 1000 },
					{ role: 'manager', text: 'World', timestamp: 2000 },
				],
			});
			expect(latestUserMessage(chat)).toBeNull();
		});

		it('returns last user message', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'first', timestamp: 1000 },
				{ role: 'manager', text: 'reply', timestamp: 2000 },
				{ role: 'user', text: 'second', timestamp: 3000 },
			];
			const chat = makeChat({ messages });
			const result = latestUserMessage(chat);
			expect(result).not.toBeNull();
			expect(result!.text).toBe('second');
			expect(result!.timestamp).toBe(3000);
		});

		it('returns single user message', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'only one', timestamp: 1000 },
			];
			const chat = makeChat({ messages });
			expect(latestUserMessage(chat)!.text).toBe('only one');
		});
	});

	describe('responseTimeMs', () => {
		it('returns null for empty messages', () => {
			const chat = makeChat({ messages: [] });
			expect(responseTimeMs(chat)).toBeNull();
		});

		it('returns null when no manager response', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'hello', timestamp: 1000 },
			];
			const chat = makeChat({ messages });
			expect(responseTimeMs(chat)).toBeNull();
		});

		it('returns null when manager responds before any user message', () => {
			const messages: ChatMessage[] = [
				{ role: 'manager', text: 'proactive', timestamp: 1000 },
			];
			const chat = makeChat({ messages });
			expect(responseTimeMs(chat)).toBeNull();
		});

		it('calculates correct time difference', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'hello', timestamp: 1000 },
				{ role: 'manager', text: 'hi there', timestamp: 3500 },
			];
			const chat = makeChat({ messages });
			expect(responseTimeMs(chat)).toBe(2500);
		});

		it('calculates time for first user-manager pair only', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'first', timestamp: 1000 },
				{ role: 'manager', text: 'reply1', timestamp: 2000 },
				{ role: 'user', text: 'second', timestamp: 5000 },
				{ role: 'manager', text: 'reply2', timestamp: 8000 },
			];
			const chat = makeChat({ messages });
			expect(responseTimeMs(chat)).toBe(1000);
		});

		it('handles multiple user messages before manager', () => {
			const messages: ChatMessage[] = [
				{ role: 'user', text: 'first', timestamp: 1000 },
				{ role: 'user', text: 'second', timestamp: 2000 },
				{ role: 'manager', text: 'reply', timestamp: 4000 },
			];
			const chat = makeChat({ messages });
			expect(responseTimeMs(chat)).toBe(2000);
		});
	});

	describe('getLastUpdate / bumpLastUpdate', () => {
		it('returns 0 when no update exists', async () => {
			const result = await getLastUpdate(cache, TEST_ORG);
			expect(result).toBe(0);
		});

		it('returns timestamp after bump', async () => {
			await bumpLastUpdate(cache, TEST_ORG);
			const result = await getLastUpdate(cache, TEST_ORG);
			expect(result).toBeGreaterThan(0);
			expect(result).toBeLessThanOrEqual(Date.now());
		});

		it('returns latest timestamp after multiple bumps', async () => {
			await bumpLastUpdate(cache, TEST_ORG);
			const first = await getLastUpdate(cache, TEST_ORG);
			await new Promise((r) => setTimeout(r, 10));
			await bumpLastUpdate(cache, TEST_ORG);
			const second = await getLastUpdate(cache, TEST_ORG);
			expect(second).toBeGreaterThanOrEqual(first);
		});
	});
});
