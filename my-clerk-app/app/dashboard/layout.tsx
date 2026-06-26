import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { Nav } from '@/components/dashboard/nav'
import { QueryProvider } from '@/components/dashboard/query-provider'
import { OfflineBanner } from '@/components/dashboard/offline-banner'
import { ThemeAccentProvider } from '@/components/dashboard/theme-accent-provider'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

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
