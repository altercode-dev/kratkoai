import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { Env } from "./types/env";
import { AppError, handleAppError } from "./utils/errors";
import { authMiddleware } from "./services/auth";
import { rateLimitMiddleware } from "./middleware/rate-limit";
import webhookRoutes from "./routes/webhook";
import chatRoutes from "./routes/chats";
import statsRoutes from "./routes/stats";
import knowledgeRoutes from "./routes/knowledge";
import botRoutes from "./routes/bot";
import streamRoutes from "./routes/stream";
import settingsRoutes from "./routes/settings";

const app = new Hono<{ Bindings: Env }>();

// ============================================
// MIDDLEWARE
// ============================================

app.use("*", logger());

// CORS: restrict to production domains
const ALLOWED_ORIGINS = [
  "https://kratkoai.com",
  "https://www.kratkoai.com",
  "https://app.kratkoai.com",
  "https://kratkoai-bot-git.vladobot20006.workers.dev",
  "http://localhost:3000",  // Next.js dev
  "http://localhost:8788",  // Wrangler dev
];

app.use("/api/*", cors({
  origin: ALLOWED_ORIGINS,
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

// ============================================
// ERROR HANDLING
// ============================================

app.onError(handleAppError);

app.notFound((c) => {
  throw new AppError("Not Found", 404);
});

export { app };
