'use client'

import { useAuth } from '@/lib/auth/hooks'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Nav } from '@/components/dashboard/nav'
import { DevAuthBanner } from '@/components/auth/dev-banner'
import { QueryProvider } from '@/components/dashboard/query-provider'
import { OfflineBanner } from '@/components/dashboard/offline-banner'
import { ThemeAccentProvider } from '@/components/dashboard/theme-accent-provider'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId, isLoaded, isSignedIn } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      router.replace('/sign-in')
    }
  }, [isLoaded, isSignedIn, router])

  // Nothing until the OIDC session is restored, or while redirecting out.
  if (!isLoaded || !isSignedIn || !userId) return null

  return (
    <div className="flex flex-col h-screen bg-[var(--kr-bg)] text-[var(--kr-text)]">
      <DevAuthBanner />
      <QueryProvider>
        <ThemeAccentProvider />
        <Nav />
        <OfflineBanner />
        <main className="flex-1 overflow-hidden">{children}</main>
      </QueryProvider>
    </div>
  )
}