import { Hono, type Context } from "hono";
import { cors } from "hono/cors";
import { AppEnv } from "./types/hono";
import type { Container } from "./container";
import { AppError, handleAppError } from "./utils/errors";
import { authMiddleware } from "./services/auth";
import { rateLimitMiddleware } from "./middleware/rate-limit";
import { requestIdMiddleware } from "./middleware/request-id";
import { createLogger, Logger } from "./utils/logger";
import webhookRoutes from "./routes/webhook";
import chatRoutes from "./routes/chats";
import statsRoutes from "./routes/stats";
import knowledgeRoutes from "./routes/knowledge";
import botRoutes from "./routes/bot";
import streamRoutes from "./routes/stream";
import settingsRoutes from "./routes/settings";
import gdprRoutes from "./routes/gdpr";

export type { Logger };

// Cloudflare-era origins. Kept so the Workers deployment behaves unchanged;
// the Node runtime adds its own through `allowedOrigins`.
const STATIC_ORIGINS = [
  "https://kratkoai.com",
  "https://www.kratkoai.com",
  "https://app.kratkoai.com",
  "https://kratkoai-dashboard.pages.dev",
  "https://kratkoai-3oh.pages.dev",
  "https://kratkoai-bot-git.vladobot20006.workers.dev",
  "http://localhost:3000",
  "http://localhost:8788",
];

export interface AppOptions {
  /**
   * How a request finds its Container.
   *
   * On Workers this builds one per request from the bindings. On Node the
   * container owns connection pools, so it is built once at startup and this
   * simply returns it.
   */
  resolveServices: (c: Context<AppEnv>) => Container;
  /** Extra browser origins permitted to call the API. */
  allowedOrigins?: string[];
}

export function createApp(options: AppOptions): Hono<AppEnv> {
  const app = new Hono<AppEnv>();
  const allowed = new Set([...STATIC_ORIGINS, ...(options.allowedOrigins ?? [])]);

  // ============================================
  // MIDDLEWARE
  // ============================================

  app.use("*", requestIdMiddleware);

  app.use("*", async (c, next) => {
    c.set("logger", createLogger({ requestId: c.get("requestId") }));
    await next();
  });

  // Infrastructure enters the request here and nowhere else.
  app.use("*", async (c, next) => {
    c.set("services", options.resolveServices(c));
    await next();
  });

  function isAllowedOrigin(origin: string): string {
    if (allowed.has(origin)) return origin;
    // Cloudflare Pages and Workers preview deployments.
    if (/^https:\/\/[a-z0-9-]+\.pages\.dev$/.test(origin)) return origin;
    if (/^https:\/\/[a-z0-9-]+\.workers\.dev$/.test(origin)) return origin;
    return "";
  }

  app.use("/api/*", cors({
    origin: isAllowedOrigin,
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "HEAD"],
    allowHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    maxAge: 86400,
    credentials: true,
  }));

  // ============================================
  // HEALTH CHECK (no auth required)
  // ============================================

  app.get("/health", (c) => {
    return c.json({
      status: "ok",
      version: "2.0.0",
      timestamp: new Date().toISOString(),
      environment: c.get("services").config.environment,
    });
  });

  // ============================================
  // ROUTES
  // ============================================

  app.route("/webhook", webhookRoutes);
  app.route("/api/webhook", webhookRoutes);

  app.use("/api/*", rateLimitMiddleware);
  app.use("/api/*", authMiddleware);

  app.route("/api", chatRoutes);
  app.route("/api/stats", statsRoutes);
  app.route("/api/knowledge", knowledgeRoutes);
  app.route("/api/bot", botRoutes);
  app.route("/api/stream", streamRoutes);
  app.route("/api/settings", settingsRoutes);
  app.route("/api/gdpr", gdprRoutes);

  // ============================================
  // ERROR HANDLING
  // ============================================

  app.onError(handleAppError);

  app.notFound(() => {
    throw new AppError(404, "Not Found");
  });

  return app;
}
