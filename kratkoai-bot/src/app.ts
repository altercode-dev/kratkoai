import { Hono } from "hono";
import { logger } from "hono/logger";
import { cors } from "hono/cors";
import { Env } from "./types/env";
import { authMiddleware } from "./services/auth";
import { rateLimitMiddleware } from "./middleware/rate-limit";
import webhookRoutes from "./routes/webhook";
import chatRoutes from "./routes/chats";
import statsRoutes from "./routes/stats";
import knowledgeRoutes from "./routes/knowledge";
import botRoutes from "./routes/bot";
import streamRoutes from "./routes/stream";

const app = new Hono<{ Bindings: Env }>();

app.use("*", logger());

app.use("/api/*", cors({
  origin: "*",
  allowMethods: ["GET", "POST", "OPTIONS", "HEAD"],
  allowHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
  maxAge: 86400,
}));

app.route("/webhook", webhookRoutes);
app.route("/api/webhook", webhookRoutes);

app.use("/api/*", rateLimitMiddleware);
app.use("/api/*", authMiddleware);

app.route("/api", chatRoutes);
app.route("/api/stats", statsRoutes);
app.route("/api/knowledge", knowledgeRoutes);
app.route("/api/bot", botRoutes);
app.route("/api/stream", streamRoutes);

app.notFound((c) => c.text("Not Found", 404));

export { app };
