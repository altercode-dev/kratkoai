import { startDevServer } from "./dev-server";
import { createLogger } from "../utils/logger";

startDevServer().catch((error) => {
  createLogger().error("Dev server failed to start", { error: String(error) });
  process.exit(1);
});
