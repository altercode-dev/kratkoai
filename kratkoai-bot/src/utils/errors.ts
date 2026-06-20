import { Context } from "hono";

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

export function handleAppError(c: Context, err: unknown): Response {
  if (err instanceof AppError) {
    return c.json(
      { error: err.message, ...(err.details ? { details: err.details } : {}) },
      err.statusCode as any,
    );
  }

  console.error("[error]", err);
  return c.json({ error: "Internal Server Error" }, 500);
}
