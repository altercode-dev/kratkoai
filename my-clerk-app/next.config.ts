import type { NextConfig } from 'next'

/**
 * Static export: the dashboard is served from object storage behind a CDN,
 * with no Node server of its own.
 *
 * The webpack aliases that used to live here stubbed out Clerk's server-only
 * modules so a static build would not pull them in. Keycloak's flow is
 * entirely browser-side, so there is nothing to stub.
 */
const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
}

export default nextConfig
