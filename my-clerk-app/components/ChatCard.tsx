"use client";

import Link from "next/link";
import { StatusBadge, PriorityBadge } from "./StatusBadge";
import type { Chat } from "@/lib/types";

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "только что";
  if (min < 60) return `${min}м назад`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h}ч назад`;
  return `${Math.floor(h / 24)}д назад`;
}

export function ChatCard({ chat }: { chat: Chat }) {
  const lastMessage = chat.messages[chat.messages.length - 1];
  const isOverdue = chat.slaMinutes < 0 && chat.status !== "resolved" && chat.status !== "closed";

  return (
    <Link
      href={`/dashboard/chat/${chat.id}`}
      className={`block rounded-lg border bg-white p-4 transition-shadow hover:shadow-md ${
        isOverdue ? "border-red-300" : "border-zinc-200"
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-medium text-zinc-900">{chat.senderName}</p>
          {chat.senderUsername && (
            <p className="text-xs text-zinc-400">@{chat.senderUsername}</p>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1">
          <PriorityBadge priority={chat.priority} />
          <span className="text-xs text-zinc-400">{timeAgo(chat.updatedAt)}</span>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <StatusBadge status={chat.status} />
        <span className="text-xs text-zinc-400">{chat.category}</span>
        {isOverdue && (
          <span className="text-xs font-medium text-red-500">
            SLA: {Math.abs(chat.slaMinutes)}м просрочено
          </span>
        )}
      </div>

      {lastMessage && (
        <p className="mt-2 truncate text-sm text-zinc-600">{lastMessage.text}</p>
      )}

      {lastMessage?.aiSuggestion && (
        <p className="mt-1 truncate text-xs text-indigo-500">
          AI: {lastMessage.aiSuggestion}
        </p>
      )}
    </Link>
  );
}
