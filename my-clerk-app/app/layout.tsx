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
        <Providers>
          {children}
        </Providers>
        <ToastContainer />
        <CookieConsent />
      </body>
    </html>
  )
}
