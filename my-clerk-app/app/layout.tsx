import type { Metadata, Viewport } from 'next'
import './globals.css'
import { Providers } from '@/components/providers'
import { ToastContainer } from '@/components/ui/toast'
import { CookieConsent } from '@/components/cookie-consent'

export const metadata: Metadata = {
  title: 'KratkoAI — Support Dashboard',
  description: 'AI-powered Telegram support dashboard',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="h-full font-sans">
        {/* Skip navigation — sr-only until focused, then snaps into view */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[9999] focus:px-4 focus:py-2 focus:bg-[#00e5ff] focus:text-[#0a0c10] focus:font-mono focus:text-xs focus:font-bold focus:rounded-md focus:no-underline"
        >
          Skip to main content
        </a>
        <Providers>
          {children}
        </Providers>
        <ToastContainer />
        <CookieConsent />
      </body>
    </html>
  )
}
