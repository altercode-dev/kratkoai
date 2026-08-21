import { Hono } from "hono";
import { AppEnv } from "../types/hono";
import { TicketStatus, TicketPriority } from "../types/env";
import { responseTimeMs } from "../domain/chat";
import { AppError } from "../utils/errors";

/**
 * Chats scanned for SLA risk and average response time.
 *
 * Bounded because these are computed in memory over whole conversations.
 * Counts come from the same window, matching the previous behaviour — the KV
 * index this replaced was itself capped at 500.
 */
const STATS_WINDOW = 500;

const stats = new Hono<AppEnv>();

stats.get("/", async (c) => {
  const auth = c.get("auth");
  const repo = c.get("services").chats;
  if (!repo) throw new AppError(503, "Chat storage unavailable");

  const chats = await repo.getChats(auth.orgId, { limit: STATS_WINDOW });
  const now = Date.now();
  const todayStart = new Date().setHours(0, 0, 0, 0);
  const weekStart = now - 7 * 24 * 60 * 60 * 1000;
  const monthStart = now - 30 * 24 * 60 * 60 * 1000;

  const result = {
    today: 0,
    week: 0,
    month: 0,
    total: chats.length,
    byStatus: { new: 0, processing: 0, resolved: 0, closed: 0, escalated: 0 } as Record<TicketStatus, number>,
    byCategory: {} as Record<string, number>,
    byPriority: { P1: 0, P2: 0, P3: 0 } as Record<TicketPriority, number>,
    slaRisk: [] as Array<{ id: string; minutesLeft: number; priority: TicketPriority }>,
    avgResponseTimeMinutes: 0,
    avgResponseTimeLabel: "—",
  };

  let responseTotalMs = 0;
  let responseCount = 0;

  for (const chat of chats) {
    if (chat.createdAt >= todayStart) result.today++;
    if (chat.createdAt >= weekStart) result.week++;
    if (chat.createdAt >= monthStart) result.month++;

    result.byStatus[chat.status]++;
    result.byPriority[chat.priority]++;
    result.byCategory[chat.category] = (result.byCategory[chat.category] ?? 0) + 1;

    if (chat.status !== "resolved" && chat.status !== "closed") {
      const elapsedMin = (now - chat.updatedAt) / 60000;
      const minutesLeft = chat.slaMinutes - elapsedMin;
      if (minutesLeft < chat.slaMinutes * 0.25) {
        result.slaRisk.push({ id: chat.id, minutesLeft: Math.round(minutesLeft), priority: chat.priority });
      }
    }

    const rt = responseTimeMs(chat);
    if (rt !== null && rt > 0) {
      responseTotalMs += rt;
      responseCount++;
    }
  }

  if (responseCount > 0) {
    const avgMs = responseTotalMs / responseCount;
    const avgMin = Math.round(avgMs / 60000);
    result.avgResponseTimeMinutes = avgMin;
    if (avgMin < 60) {
      result.avgResponseTimeLabel = avgMin + "m";
    } else {
      const h = Math.floor(avgMin / 60);
      const m = avgMin % 60;
      result.avgResponseTimeLabel = m > 0 ? h + "h " + m + "m" : h + "h";
    }
  }

  return c.json(result);
});

export default stats;
