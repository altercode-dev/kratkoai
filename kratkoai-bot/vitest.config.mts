import { defineWorkersConfig } from '@cloudflare/vitest-pool-workers/config';

export default defineWorkersConfig({
	test: {
		// test-node/ runs on plain Node via vitest.node.config.mts — workerd
		// cannot load the PostgreSQL driver.
		include: ['test/**/*.spec.ts'],
		poolOptions: {
			workers: {
				wrangler: { configPath: './wrangler.jsonc' },
				miniflare: {},
				remoteBindings: false,
			},
		},
	},
});
