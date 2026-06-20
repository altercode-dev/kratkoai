"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import { getHistory, setStatus, regenerate } from "@/lib/api";
import { StatusBadge, PriorityBadge } from "@/components/StatusBadge";
import { ReplyForm } from "@/components/ReplyForm";
import type { Chat, TicketStatus } from "@/lib/types";

const STATUSES: TicketStatus[] = ["new", "processing", "resolved", "closed", "escalated"];
const STATUS_LABELS: Record<TicketStatus, string> = {
  new: "Новый",
  processing: "В работе",
  resolved: "Решён",
  closed: "Закрыт",
  escalated: "Эскалирован",
};

function formatTime(ms: number) {
  return new Date(ms).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function ChatPage(props: PageProps<"/dashboard/chat/[id]">) {
  const { id } = use(props.params);
  const router = useRouter();
  const { getToken, isLoaded } = useAuth();
  const [token, setToken] = useState<string | null>(null);
  const [chat, setChat] = useState<Chat | null>(null);
  const [loading, setLoading] = useState(true);
  const [changing, setChanging] = useState(false);

  useEffect(() => {
    if (!isLoaded) return;
    getToken().then((t) => setToken(t));
  }, [isLoaded, getToken]);

  useEffect(() => {
    if (!token) return;
    getHistory(token, { limit: 500 })
      .then(({ chats }) => {
        setChat(chats.find((c) => c.id === id) ?? null);
      })
      .finally(() => setLoading(false));
  }, [id, token]);

  async function handleStatusChange(status: TicketStatus) {
    if (!token || !chat) return;
    setChanging(true);
    try {
      const { chat: updated } = await setStatus(token, chat.id, status);
      setChat(updated);
    } finally {
      setChanging(false);
    }
  }

  async function handleRegenerate() {
    if (!token || !chat) return;
    setChanging(true);
    try {
      const { chat: updated } = await regenerate(token, chat.id);
      setChat(updated);
    } finally {
      setChanging(false);
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-sm text-zinc-400">Загрузка...</p>
      </div>
    );
  }

  if (!chat) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3">
        <p className="text-zinc-500">Тикет не найден</p>
        <button onClick={() => router.back()} className="text-sm text-indigo-600 underline">
          Назад
        </button>
      </div>
    );
  }

  const lastUserMsg = [...chat.messages].reverse().find((m) => m.role === "user");

  return (
    <div className="h-full overflow-y-auto p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-sm text-zinc-400 hover:text-zinc-700">
            ← Назад
          </button>
          <h1 className="text-lg font-semibold text-zinc-900">{chat.senderName}</h1>
          {chat.senderUsername && <span className="text-sm text-zinc-400">@{chat.senderUsername}</span>}
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-zinc-200 bg-white p-4">
          <StatusBadge status={chat.status} />
          <PriorityBadge priority={chat.priority} />
          <span className="text-sm text-zinc-400">{chat.category}</span>
          <span className="ml-auto text-xs text-zinc-400">Обновлён: {formatTime(chat.updatedAt)}</span>
        </div>

        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <button
              key={s}
              disabled={changing || chat.status === s}
              onClick={() => handleStatusChange(s)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                chat.status === s
                  ? "bg-zinc-900 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-400"
              } disabled:opacity-40`}
            >
              {STATUS_LABELS[s]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white p-4">
          <p className="text-xs font-medium text-zinc-400">Переписка</p>
          {chat.messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === "manager" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[80%] rounded-xl px-3 py-2 text-sm ${
                  msg.role === "manager"
                    ? "bg-indigo-600 text-white"
                    : "bg-zinc-100 text-zinc-800"
                }`}
              >
                <p>{msg.text}</p>
                {msg.aiSuggestion && (
                  <p className="mt-1 text-xs opacity-70">AI: {msg.aiSuggestion}</p>
                )}
                <p className="mt-1 text-right text-xs opacity-50">{formatTime(msg.timestamp)}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-zinc-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-medium text-zinc-400">Ответить</p>
            <button
              onClick={handleRegenerate}
              disabled={changing}
              className="text-xs text-indigo-500 hover:underline disabled:opacity-40"
            >
              Перегенерировать AI ответ
            </button>
          </div>
          {token && (
            <ReplyForm
              chatId={chat.chatId}
              token={token}
              aiSuggestion={lastUserMsg?.aiSuggestion}
              onSent={() => {
                getHistory(token, { limit: 500 }).then(({ chats }) => {
                  const updated = chats.find((c) => c.id === id);
                  if (updated) setChat(updated);
                });
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
