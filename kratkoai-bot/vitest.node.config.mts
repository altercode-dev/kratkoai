import { defineConfig } from "vitest/config";

/**
 * Node-side test project.
 *
 * The main suite runs inside workerd via @cloudflare/vitest-pool-workers,
 * which cannot load the `pg` driver or PGlite. Anything that talks
 * PostgreSQL lives here and runs on plain Node instead.
 */
export default defineConfig({
  test: {
    include: ["test-node/**/*.spec.ts"],
    environment: "node",
    // PGlite boots a WASM PostgreSQL per suite; the default 5s is tight.
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
