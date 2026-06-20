"use client";

import { useState, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { getBotStatus, connectBot, disconnectBot } from "@/lib/api";
import type { BotStatus } from "@/lib/types";

export default function SettingsPage() {
  const { getToken, isLoaded } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [botStatus, setBotStatus] = useState<BotStatus | null>(null);
  const [botToken, setBotToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isLoaded) return;
    getToken().then((t) => {
      if (!t) return;
      setToken(t);
      getBotStatus(t)
        .then(setBotStatus)
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    });
  }, [isLoaded, getToken]);

  async function handleConnect(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !botToken.trim()) return;
    setWorking(true);
    setError(null);
    setSuccess(null);
    try {
      await connectBot(token, botToken.trim());
      const status = await getBotStatus(token);
      setBotStatus(status);
      setBotToken("");
      setSuccess("Бот успешно подключён!");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setWorking(false);
    }
  }

  async function handleDisconnect() {
    if (!token) return;
    setWorking(true);
    setError(null);
    setSuccess(null);
    try {
      await disconnectBot(token);
      setBotStatus({ connected: false });
      setSuccess("Бот отключён.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setWorking(false);
    }
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-lg space-y-6">
        <h1 className="text-xl font-semibold text-zinc-900">Настройки</h1>

        {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</div>}
        {success && <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-600">{success}</div>}

        <div className="rounded-lg border border-zinc-200 bg-white p-5 space-y-4">
          <h2 className="font-medium text-zinc-800">Telegram бот</h2>

          {loading ? (
            <p className="text-sm text-zinc-400">Загрузка...</p>
          ) : botStatus?.connected ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-green-400" />
                <span className="text-sm font-medium text-zinc-700">
                  @{botStatus.bot?.username} подключён
                </span>
              </div>
              <button
                onClick={handleDisconnect}
                disabled={working}
                className="rounded-lg border border-red-200 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-40"
              >
                Отключить бота
              </button>
            </div>
          ) : (
            <form onSubmit={handleConnect} className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-zinc-300" />
                <span className="text-sm text-zinc-500">Бот не подключён</span>
              </div>
              <input
                type="text"
                placeholder="Токен бота (123456:ABC...)"
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
              />
              <button
                type="submit"
                disabled={working || !botToken.trim()}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                {working ? "Подключение..." : "Подключить бота"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
