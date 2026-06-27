import { SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';

describe('Request ID Middleware', () => {
	it('adds X-Request-Id header to responses', async () => {
		const res = await SELF.fetch('http://localhost/health');
		const requestId = res.headers.get('X-Request-Id');
		expect(requestId).toBeDefined();
		expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
	});

	it('generates unique request IDs', async () => {
		const res1 = await SELF.fetch('http://localhost/health');
		const res2 = await SELF.fetch('http://localhost/health');
		expect(res1.headers.get('X-Request-Id')).not.toBe(res2.headers.get('X-Request-Id'));
	});
});
