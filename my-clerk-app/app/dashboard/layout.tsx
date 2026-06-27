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
      router.push('/sign-in')
    }
  }, [isLoaded, userId, router])

  if (!isLoaded || !userId) {
    return <div className="h-screen bg-[var(--kr-bg)]" />
  }

  return (
    <div className="flex flex-col h-screen bg-[var(--kr-bg)] text-[var(--kr-text)]">
      <QueryProvider>
        <ThemeAccentProvider />
        <Nav />
        <OfflineBanner />
        <main id="main-content" className="flex-1 overflow-hidden pb-14 sm:pb-0">{children}</main>
      </QueryProvider>
    </div>
  )
}
