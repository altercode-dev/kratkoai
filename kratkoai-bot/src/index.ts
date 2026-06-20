import { app } from "./app";

export interface Env {
  TELEGRAM_TOKEN: string;
  OPENROUTER_API_KEY: string;
  MESSAGES_DB: KVNamespace;
  AI: Ai;
  CLERK_ISSUER: string;
  CLERK_JWKS_URL: string;
  WORKER_URL?: string;
  PUBLIC_WEBHOOK_URL?: string;
  RATE_LIMITER?: RateLimit;
}

export default {
  fetch: app.fetch,
};
