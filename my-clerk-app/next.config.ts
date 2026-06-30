import type { NextConfig } from 'next'
import path from 'path'

const nextConfig: NextConfig = {
  output: 'export',
  trailingSlash: true,
  webpack: (config) => {
    // Clerk uses server-only modules that must be stubbed for static export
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
