import { serve, type ServerType } from "@hono/node-server";
import { WebSocketServer, type WebSocket } from "ws";
import type { IncomingMessage } from "node:http";
import type { Duplex } from "node:stream";

import { createApp } from "../app";
import { loadConfig, type NodeConfig } from "./config";
import { createNodeRuntime, type NodeRuntime } from "./node-container";
import { processAIMessage } from "../queues/ai-processor";
import { runRetention } from "../services/retention";
import { authenticate } from "../services/auth";
import { createLogger } from "../utils/logger";

const logger = createLogger();

/**
 * Node entry point. Replaces three things the Workers runtime provided:
 * the fetch handler, the queue() consumer, and the scheduled() cron trigger.
 */

/**
 * WebSocket upgrade.
 *
 * On Workers a route returned a 101 and the Durable Object owned the socket.
 * Here the upgrade arrives as an HTTP `upgrade` event before routing, so it
 * is handled at the server and the socket is registered with this replica's
 * RoomRegistry.
 *
 * The token comes from the query string because browsers cannot set headers
 * on a WebSocket handshake — the same reason services/auth.ts accepts it
 * there.
 */
function attachWebSockets(server: ServerType, runtime: NodeRuntime): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request: IncomingMessage, socket: Duplex, head: Buffer) => {
    void (async () => {
      const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);

      if (url.pathname !== "/api/stream/ws") {
        socket.destroy();
        return;
      }

      // Authenticate before the handshake completes: an accepted socket that
      // is then closed still tells an unauthenticated caller the room exists.
      const auth = await authenticate(
        new Request(url, { headers: request.headers as Record<string, string> }),
        runtime.services.identity,
      );

      if (!auth) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws: WebSocket) => {
        const roomId = `org:${auth.orgId}`;

        void runtime.rooms.join(roomId, ws).catch((error) => {
          logger.error("Failed to join room", { error: String(error), roomId });
          ws.close();
        });

        ws.on("close", () => {
          void runtime.rooms.leave(roomId, ws);
        });

        ws.on("error", () => {
          void runtime.rooms.leave(roomId, ws);
        });
      });
    })().catch((error) => {
      logger.error("WebSocket upgrade failed", { error: String(error) });
      socket.destroy();
    });
  });

  return wss;
}

/**
 * Queue consumer loop.
 *
 * Cloudflare pushed batches into queue(); YMQ is pull-based, so this
 * long-polls. A message is deleted only after its handler resolves, keeping
 * delivery at-least-once — a crash mid-processing replays the task.
 */
function startQueueConsumer(runtime: NodeRuntime, signal: AbortSignal): Promise<void> {
  const consumer = runtime.consumer;
  if (!consumer) {
    logger.info("No queue configured; the webhook processes AI work inline");
    return Promise.resolve();
  }

  return (async () => {
    while (!signal.aborted) {
      try {
        const tasks = await consumer.receive();

        for (const { task, receiptHandle } of tasks) {
          try {
            await processAIMessage(task, runtime.services);
            await consumer.acknowledge(receiptHandle);
          } catch (error) {
            // Left unacknowledged on purpose: the queue redelivers it, and
            // the redrive policy moves it to the dead letter queue if it
            // keeps failing.
            logger.error("Queue task failed; leaving for redelivery", {
              error: String(error),
              chatId: task.chatId,
            });
          }
        }
      } catch (error) {
        if (signal.aborted) break;
        logger.error("Queue poll failed", { error: String(error) });
        // Back off so a broken queue does not become a hot loop.
        await new Promise((resolve) => setTimeout(resolve, 5_000));
      }
    }
  })();
}

/** Replaces the Cloudflare cron trigger for data retention. */
function startRetentionTimer(runtime: NodeRuntime, config: NodeConfig): NodeJS.Timeout {
  const timer = setInterval(() => {
    runRetention(runtime.services).catch((error) => {
      logger.error("Retention run failed", { error: String(error) });
    });
  }, config.retentionIntervalMs);

  // Do not hold the process open purely for the next retention run.
  timer.unref();
  return timer;
}

export async function start(config: NodeConfig = loadConfig()): Promise<void> {
  const runtime = createNodeRuntime(config);

  await runtime.prepare();

  const app = createApp({
    resolveServices: () => runtime.services,
    allowedOrigins: config.allowedOrigins,
  });

  const server = serve({ fetch: app.fetch, port: config.port }, (info) => {
    logger.info("KratkoAI listening", { port: info.port, environment: config.environment });
  });

  const wss = attachWebSockets(server, runtime);

  const shutdown = new AbortController();
  const consumerLoop = startQueueConsumer(runtime, shutdown.signal);
  const retentionTimer = startRetentionTimer(runtime, config);

  let stopping = false;
  const stop = async (reason: string) => {
    if (stopping) return;
    stopping = true;
    logger.info("Shutting down", { reason });

    // Order matters: stop accepting work, let in-flight tasks finish, then
    // release connections. Closing the pool first would fail live requests.
    shutdown.abort();
    clearInterval(retentionTimer);
    server.close();
    wss.close();

    await consumerLoop.catch(() => {});
    await runtime.close();

    process.exit(0);
  };

  process.on("SIGTERM", () => void stop("SIGTERM"));
  process.on("SIGINT", () => void stop("SIGINT"));
}
