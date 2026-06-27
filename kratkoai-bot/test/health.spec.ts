import { SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';

describe('Health Check', () => {
	it('GET /health returns 200 with status ok', async () => {
		const res = await SELF.fetch('http://localhost/health');
		expect(res.status).toBe(200);
		const body = await res.json() as any;
		expect(body.status).toBe('ok');
		expect(body.version).toBe('2.0.0');
		expect(body.timestamp).toBeDefined();
	});

	it('returns JSON content type', async () => {
		const res = await SELF.fetch('http://localhost/health');
		expect(res.headers.get('content-type')).toContain('application/json');
	});

	it('includes environment field', async () => {
		const res = await SELF.fetch('http://localhost/health');
		const body = await res.json() as any;
		expect(body.environment).toBeDefined();
	});
});
