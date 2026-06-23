import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',   // Static HTML export — works with Cloudflare Pages, no adapter needed
  trailingSlash: true, // Cloudflare Pages serves index.html per directory
}

export default nextConfig
