import type { NextConfig } from 'next'
import path from 'path'

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  webpack: (config) => {
    // Clerk uses "use server" in these files for cache invalidation.
    // In static export mode there is no server, so stub them out.
    config.resolve.alias = {
      ...config.resolve.alias,
      [path.resolve('./node_modules/@clerk/nextjs/dist/cjs/app-router/server-actions.js')]: false,
      [path.resolve('./node_modules/@clerk/nextjs/dist/esm/app-router/server-actions.js')]: false,
      [path.resolve('./node_modules/@clerk/nextjs/dist/cjs/app-router/keyless-actions.js')]: false,
      [path.resolve('./node_modules/@clerk/nextjs/dist/esm/app-router/keyless-actions.js')]: false,
    }
    return config
  },
}

export default nextConfig
