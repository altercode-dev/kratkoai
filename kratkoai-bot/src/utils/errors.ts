import { Context } from "hono";
import { createLogger } from "./logger";

export class AppError extends Error {
  constructor(
    public statusCode: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function handleAppError(err: unknown, c: Context): Response {
  if (err instanceof AppError) {
    return c.json(
      { error: err.message, ...(err.details ? { details: err.details } : {}) },
      err.statusCode as any,
    );
  }

  const logger = (c as any).get?.("logger") ?? createLogger();
  logger.error("Unhandled error", { error: String(err) });
  return c.json({ error: "Internal Server Error" }, 500);
}
