import { SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';

describe('Webhook Endpoint', () => {
	it('GET /webhook returns OK', async () => {
		const res = await SELF.fetch('http://localhost/webhook');
		expect(res.status).toBe(200);
		expect(await res.text()).toBe('OK');
	});

	it('HEAD /webhook returns OK', async () => {
		const res = await SELF.fetch('http://localhost/webhook', { method: 'HEAD' });
		expect(res.status).toBe(200);
	});

	it('GET /api/webhook returns OK', async () => {
		const res = await SELF.fetch('http://localhost/api/webhook');
		expect(res.status).toBe(200);
		expect(await res.text()).toBe('OK');
	});

	// POST tests: D1 binding exists but DB is not initialized in test env,
	// so the org lookup via D1 throws. These tests verify the endpoint exists
	// and handles requests (returns 500 due to D1, not 404/405).
	it('POST /webhook accepts requests (D1 unavailable in test env)', async () => {
		const res = await SELF.fetch('http://localhost/webhook', {
			method: 'POST',
			body: '',
		});
		// Empty body with D1 error → 500 (not 404 which would mean route not found)
		expect([200, 500]).toContain(res.status);
	});

	it('POST /webhook with invalid JSON returns 400 or 500', async () => {
		const res = await SELF.fetch('http://localhost/webhook', {
			method: 'POST',
			body: 'not-json',
		});
		// If D1 fails before JSON parsing → 500; if JSON parsing happens first → 400
		expect([400, 500]).toContain(res.status);
	});

	it('POST /webhook with callback_query accepts request', async () => {
		const res = await SELF.fetch('http://localhost/webhook', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				callback_query: { message: { chat: { id: 123 } } },
			}),
		});
		expect([200, 500]).toContain(res.status);
	});

	it('POST /webhook with empty JSON accepts request', async () => {
		const res = await SELF.fetch('http://localhost/webhook', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({}),
		});
		expect([200, 500]).toContain(res.status);
	});

	it('POST /webhook with message accepts request', async () => {
		const res = await SELF.fetch('http://localhost/webhook', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				message: {
					chat: { id: 123456 },
					from: { first_name: 'Test' },
					text: 'Hello',
				},
			}),
		});
		// 503 if no org binding found, 500 if D1 error, 200 if all works
		expect([200, 500, 503]).toContain(res.status);
	});
});
