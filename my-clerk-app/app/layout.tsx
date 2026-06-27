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
  maximumScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full" suppressHydrationWarning>
      <body className="h-full font-sans">
        {/* Skip navigation — visible only on keyboard focus */}
        <a
          href="#main-content"
          className="absolute left-2 top-2 z-[9999] -translate-y-20 focus:translate-y-0 transition-transform px-4 py-2 bg-[#00e5ff] text-[#0a0c10] font-mono text-xs font-bold rounded-md"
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
