export const SLA_MAP: Record<string, number> = { P1: 30, P2: 120, P3: 480 };

export const TTL_SECONDS = 60 * 60 * 24 * 30;
export const MAX_CHATS = 500;

export function normalizeBaseUrl(url: string): string {
  return url.replace(/\/$/, "");
}

export function resolvePublicBaseUrl(request: Request, config: { publicWebhookUrl?: string; workerUrl?: string }): string {
  const candidates = [config.publicWebhookUrl, config.workerUrl];
  for (const candidate of candidates) {
    const trimmed = candidate?.trim();
    if (!trimmed) continue;
    if (!/localhost|127\.0\.0\.1|0\.0\.0\.0/i.test(trimmed)) {
      return normalizeBaseUrl(trimmed);
    }
  }

  const forwardedHost = request.headers.get("x-forwarded-host") || request.headers.get("host");
  const forwardedProto =
    request.headers.get("x-forwarded-proto") ||
    new URL(request.url).protocol.replace(":", "") ||
    "https";

  if (forwardedHost) {
    return normalizeBaseUrl(`${forwardedProto}://${forwardedHost}`);
  }

  return normalizeBaseUrl(new URL(request.url).origin);
}

export function parsePositiveInt(raw: string | null, fallback: number): number {
  if (raw === null) return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
