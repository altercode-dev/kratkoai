"use client";

import { useState } from "react";
import { sendReply } from "@/lib/api";

interface ReplyFormProps {
  chatId: number;
  token: string;
  aiSuggestion?: string;
  onSent?: () => void;
}

export function ReplyForm({ chatId, token, aiSuggestion, onSent }: ReplyFormProps) {
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;

    setSending(true);
    setError(null);
    try {
      await sendReply(token, chatId, trimmed);
      setText("");
      onSent?.();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      {aiSuggestion && (
        <div className="rounded-lg bg-indigo-50 p-3 text-sm text-indigo-700">
          <p className="mb-1 text-xs font-medium text-indigo-400">AI предлагает:</p>
          <p>{aiSuggestion}</p>
          <button
            type="button"
            onClick={() => setText(aiSuggestion)}
            className="mt-1 text-xs font-medium text-indigo-600 underline hover:no-underline"
          >
            Использовать
          </button>
        </div>
      )}

      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Напишите ответ клиенту..."
        rows={3}
        disabled={sending}
        className="w-full resize-none rounded-lg border border-zinc-200 p-3 text-sm outline-none focus:border-indigo-400 focus:ring-1 focus:ring-indigo-400 disabled:opacity-50"
      />

      {error && <p className="text-xs text-red-500">{error}</p>}

      <button
        type="submit"
        disabled={sending || !text.trim()}
        className="self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-40"
      >
        {sending ? "Отправка..." : "Отправить в Telegram"}
      </button>
    </form>
  );
}
