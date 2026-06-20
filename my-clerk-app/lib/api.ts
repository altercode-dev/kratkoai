import type { Chat, Stats, BotStatus } from "./types";

const BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://kratkoai-bot.vladobot20006.workers.dev").replace(/\/$/, "");

async function request<T>(path: string, token: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...options,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: res.statusText }));
    throw Object.assign(new Error(body.error ?? res.statusText), { status: res.status });
  }

  return res.json();
}

export async function getHistory(
  token: string,
  params?: { limit?: number; since?: number; status?: string }
): Promise<{ chats: Chat[]; total: number }> {
  const qs = new URLSearchParams();
  if (params?.limit) qs.set("limit", String(params.limit));
  if (params?.since) qs.set("since", String(params.since));
  if (params?.status) qs.set("status", params.status);
  const query = qs.toString() ? `?${qs}` : "";
  return request(`/api/history${query}`, token);
}

export async function getStream(token: string): Promise<{ lastUpdate: number }> {
  return request("/api/stream", token);
}

export async function getStats(token: string): Promise<Stats> {
  return request("/api/stats", token);
}

export async function sendReply(
  token: string,
  chatId: number,
  text: string
): Promise<{ ok: boolean; chat: Chat }> {
  return request("/api/send", token, {
    method: "POST",
    body: JSON.stringify({ chatId, text }),
  });
}

export async function setStatus(
  token: string,
  id: string,
  status: string
): Promise<{ ok: boolean; chat: Chat }> {
  return request(`/api/chat/${id}/status`, token, {
    method: "POST",
    body: JSON.stringify({ status }),
  });
}

export async function regenerate(
  token: string,
  id: string
): Promise<{ ok: boolean; chat: Chat }> {
  return request(`/api/chat/${id}/regenerate`, token, { method: "POST" });
}

export async function getBotStatus(token: string): Promise<BotStatus> {
  return request("/api/bot/status", token);
}

export async function connectBot(
  token: string,
  botToken: string
): Promise<{ ok: boolean; bot: { id: number; username: string } }> {
  return request("/api/bot/connect", token, {
    method: "POST",
    body: JSON.stringify({ botToken }),
  });
}

export async function disconnectBot(token: string): Promise<{ ok: boolean }> {
  return request("/api/bot/disconnect", token, { method: "POST" });
}

export async function getKnowledge(
  token: string
): Promise<{ content: string; size: number; updatedAt: number; hasKnowledge: boolean }> {
  return request("/api/knowledge", token);
}

export async function saveKnowledge(token: string, content: string): Promise<{ ok: boolean }> {
  return request("/api/knowledge", token, {
    method: "POST",
    body: JSON.stringify({ content }),
  });
}
