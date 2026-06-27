import { SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';

describe('Authentication', () => {
	it('returns 401 for /api/history without token', async () => {
		const res = await SELF.fetch('http://localhost/api/history');
		expect(res.status).toBe(401);
	});

	it('returns 401 for /api/stats without token', async () => {
		const res = await SELF.fetch('http://localhost/api/stats');
		expect(res.status).toBe(401);
	});

	it('returns 401 for /api/send without token', async () => {
		const res = await SELF.fetch('http://localhost/api/send', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ chatId: 1, text: 'hello' }),
		});
		expect(res.status).toBe(401);
	});

	it('returns 401 for /api/settings without token', async () => {
		const res = await SELF.fetch('http://localhost/api/settings');
		expect(res.status).toBe(401);
	});

	it('returns 401 for /api/gdpr/export without token', async () => {
		const res = await SELF.fetch('http://localhost/api/gdpr/export');
		expect(res.status).toBe(401);
	});

	it('returns 401 for /api/gdpr/delete without token', async () => {
		const res = await SELF.fetch('http://localhost/api/gdpr/delete', { method: 'DELETE' });
		expect(res.status).toBe(401);
	});

	it('returns 200 for /health without token', async () => {
		const res = await SELF.fetch('http://localhost/health');
		expect(res.status).toBe(200);
	});

	it('returns OK for /webhook without token', async () => {
		const res = await SELF.fetch('http://localhost/webhook');
		expect(res.status).toBe(200);
	});

	it('returns 401 for /api/* with invalid Bearer token', async () => {
		const res = await SELF.fetch('http://localhost/api/history', {
			headers: { Authorization: 'Bearer invalid-token-12345' },
		});
		expect(res.status).toBe(401);
	});
});
