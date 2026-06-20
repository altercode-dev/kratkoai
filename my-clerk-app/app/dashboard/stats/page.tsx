"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { getStats } from "@/lib/api";
import { StatsPanel } from "@/components/StatsPanel";
import type { Stats } from "@/lib/types";

export default function StatsPage() {
  const { getToken, isLoaded } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    getToken().then((token) => {
      if (!token) return;
      getStats(token)
        .then(setStats)
        .catch((e) => setError(e.message));
    });
  }, [isLoaded, getToken]);

  if (error) {
    return (
      <div className="p-6">
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">Ошибка: {error}</div>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-4 text-xl font-semibold text-zinc-900">Статистика</h1>
        {stats ? (
          <StatsPanel stats={stats} />
        ) : (
          <p className="text-sm text-zinc-400">Загрузка...</p>
        )}
      </div>
    </div>
  );
}
