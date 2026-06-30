'use client'

import { useAuth } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { Nav } from '@/components/dashboard/nav'
import { QueryProvider } from '@/components/dashboard/query-provider'
import { OfflineBanner } from '@/components/dashboard/offline-banner'
import { ThemeAccentProvider } from '@/components/dashboard/theme-accent-provider'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId, isLoaded } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (isLoaded && !userId) {
      router.replace('/sign-in')
    }
  }, [isLoaded, userId, router])

  // Show nothing while Clerk loads or redirecting
  if (!isLoaded || !userId) return null

  return (
    <div className="flex flex-col h-screen bg-[var(--kr-bg)] text-[var(--kr-text)]">
      <QueryProvider>
        <ThemeAccentProvider />
        <Nav />
        <OfflineBanner />
        <main className="flex-1 overflow-hidden">{children}</main>
      </QueryProvider>
    </div>
  )
}