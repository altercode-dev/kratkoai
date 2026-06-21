import { auth } from '@clerk/nextjs/server'
import { redirect } from 'next/navigation'
import { Nav } from '@/components/dashboard/nav'
import { QueryProvider } from '@/components/dashboard/query-provider'

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth()
  if (!userId) redirect('/sign-in')

  return (
    <div className="flex flex-col h-screen bg-[#0a0c10] text-[#e8eaf2]">
      <QueryProvider>
        <Nav />
        <main className="flex-1 overflow-hidden">{children}</main>
      </QueryProvider>
    </div>
  )
}
