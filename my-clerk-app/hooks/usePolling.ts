"use client";

import { useEffect, useRef, useCallback } from "react";
import { getStream, getHistory } from "@/lib/api";
import type { Chat } from "@/lib/types";

interface UsePollingOptions {
  token: string | null;
  interval?: number;
  onChats: (chats: Chat[]) => void;
  onError?: (err: Error) => void;
}

export function usePolling({ token, interval = 3000, onChats, onError }: UsePollingOptions) {
  const lastSeenRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const tick = useCallback(async () => {
    if (!token) return;
    try {
      const { lastUpdate } = await getStream(token);
      if (lastUpdate > lastSeenRef.current) {
        lastSeenRef.current = lastUpdate;
        const { chats } = await getHistory(token, { limit: 500 });
        onChats(chats);
      }
    } catch (err) {
      onError?.(err as Error);
    }
  }, [token, onChats, onError]);

  useEffect(() => {
    if (!token) return;

    // seed initial load
    getHistory(token, { limit: 500 })
      .then(({ chats }) => {
        if (chats.length > 0) {
          lastSeenRef.current = Math.max(...chats.map((c) => c.updatedAt));
        }
        onChats(chats);
      })
      .catch((err) => onError?.(err));

    timerRef.current = setInterval(tick, interval);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [token, interval, tick, onChats, onError]);
}
