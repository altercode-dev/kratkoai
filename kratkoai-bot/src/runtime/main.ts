import { start } from "./server";
import { createLogger } from "../utils/logger";

start().catch((error) => {
  // Configuration and Qdrant provisioning both fail here. Exiting non-zero
  // lets the orchestrator restart or halt the rollout rather than leaving a
  // container that answers health checks but cannot serve a request.
  createLogger().error("Failed to start", { error: String(error) });
  process.exit(1);
});
