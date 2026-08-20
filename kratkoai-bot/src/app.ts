import { Hono } from "hono";
import { cors } from "hono/cors";
import { AppEnv } from "./types/hono";
import { createContainer } from "./container";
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

const app = new Hono<AppEnv>();

// ============================================
// MIDDLEWARE
// ============================================

app.use("*", requestIdMiddleware);

app.use("*", async (c, next) => {
  const requestId = c.get("requestId");
  const logger = createLogger({ requestId });
  c.set("logger", logger);
  await next();
});

// Bindings become ports here and nowhere else. Construction is cheap —
// the only cross-request state is the JWKS cache, which the identity
// adapter keeps at module scope.
app.use("*", async (c, next) => {
  c.set("services", createContainer(c.env));
  await next();
});

// CORS: restrict to known production domains + any Cloudflare Pages preview
const STATIC_ORIGINS = new Set([
  "https://kratkoai.com",
  "https://www.kratkoai.com",
  "https://app.kratkoai.com",
  "https://kratkoai-dashboard.pages.dev",
  "https://kratkoai-3oh.pages.dev",
  "https://kratkoai-bot-git.vladobot20006.workers.dev",
  "http://localhost:3000",
  "http://localhost:8788",
]);

// Also allow any Cloudflare Pages preview deployment (*.pages.dev)
// and any Cloudflare Workers preview (*.workers.dev).
function isAllowedOrigin(origin: string): string {
  if (STATIC_ORIGINS.has(origin)) return origin;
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
    environment: c.env.ENVIRONMENT || "production",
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

app.notFound((c) => {
  throw new AppError(404, "Not Found");
});

export { app };