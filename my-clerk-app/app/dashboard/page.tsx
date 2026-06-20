"use client";

import { useState, useCallback, useEffect } from "react";
import { useAuth } from "@clerk/nextjs";
import { ChatList } from "@/components/ChatList";
import { usePolling } from "@/hooks/usePolling";
import type { Chat } from "@/lib/types";

export default function DashboardPage() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [chats, setChats] = useState<Chat[]>([]);
  const [error, setError] = useState<string | null>(null);

  const onChats = useCallback((c: Chat[]) => setChats(c), []);
  const onError = useCallback((e: Error) => setError(e.message), []);

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      getToken().then(setToken);
    }
  }, [isLoaded, isSignedIn, getToken]);

  usePolling({ token, onChats, onError });

  if (!isLoaded) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-zinc-400">Загрузка...</p>
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-6">
      {error && (
        <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
          Ошибка: {error}
        </div>
      )}
      <div className="mx-auto max-w-4xl">
        <h1 className="mb-4 text-xl font-semibold text-zinc-900">Тикеты поддержки</h1>
        <ChatList chats={chats} />
      </div>
    </div>
  );
}
