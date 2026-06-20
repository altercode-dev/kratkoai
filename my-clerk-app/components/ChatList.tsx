"use client";

import { useState } from "react";
import { ChatCard } from "./ChatCard";
import type { Chat, TicketStatus } from "@/lib/types";

const FILTERS: { label: string; value: TicketStatus | "all" }[] = [
  { label: "Все", value: "all" },
  { label: "Новые", value: "new" },
  { label: "В работе", value: "processing" },
  { label: "Эскалированы", value: "escalated" },
  { label: "Решены", value: "resolved" },
  { label: "Закрыты", value: "closed" },
];

export function ChatList({ chats }: { chats: Chat[] }) {
  const [filter, setFilter] = useState<TicketStatus | "all">("all");
  const [search, setSearch] = useState("");

  const visible = chats.filter((c) => {
    if (filter !== "all" && c.status !== filter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        c.senderName.toLowerCase().includes(q) ||
        c.senderUsername.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q))
      );
    }
    return true;
  });

  return (
    <div className="flex h-full flex-col gap-3">
      <input
        type="text"
        placeholder="Поиск по имени или сообщению..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400"
      />

      <div className="flex flex-wrap gap-1.5">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              filter === f.value
                ? "bg-indigo-600 text-white"
                : "bg-white text-zinc-600 border border-zinc-200 hover:border-indigo-300"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <p className="text-xs text-zinc-400">{visible.length} тикетов</p>

      <div className="flex flex-col gap-2 overflow-y-auto">
        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-zinc-400">Нет тикетов</p>
        ) : (
          visible.map((chat) => <ChatCard key={chat.id} chat={chat} />)
        )}
      </div>
    </div>
  );
}
