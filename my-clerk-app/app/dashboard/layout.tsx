import Link from "next/link";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-6">
        <Link href="/dashboard" className="text-base font-semibold text-zinc-900">
          KratkoAI
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          <Link href="/dashboard" className="text-zinc-600 hover:text-zinc-900">
            Тикеты
          </Link>
          <Link href="/dashboard/stats" className="text-zinc-600 hover:text-zinc-900">
            Статистика
          </Link>
          <Link href="/dashboard/settings" className="text-zinc-600 hover:text-zinc-900">
            Настройки
          </Link>
        </nav>
      </header>
      <main className="flex-1 overflow-hidden">{children}</main>
    </div>
  );
}
