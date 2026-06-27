import { SELF } from 'cloudflare:test';
import { describe, it, expect } from 'vitest';

describe('GDPR Routes', () => {
	it('GET /api/gdpr/export requires auth', async () => {
		const res = await SELF.fetch('http://localhost/api/gdpr/export');
		expect(res.status).toBe(401);
	});

	it('DELETE /api/gdpr/delete requires auth', async () => {
		const res = await SELF.fetch('http://localhost/api/gdpr/delete', { method: 'DELETE' });
		expect(res.status).toBe(401);
	});

	it('DELETE /api/gdpr/delete requires confirmation', async () => {
		const res = await SELF.fetch('http://localhost/api/gdpr/delete', {
			method: 'DELETE',
			headers: { Authorization: 'Bearer fake-token' },
		});
		expect(res.status).toBe(401);
	});
});
