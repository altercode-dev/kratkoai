/**
 * Shared Hono generic for every router in the app.
 *
 * `services` is set once by middleware in app.ts and is how handlers reach
 * infrastructure. Handlers should read bindings off `c.env` only for plain
 * configuration values (TELEGRAM_TOKEN, ENVIRONMENT); anything with behaviour
 * behind it belongs on the container.
 */

import type { Env, AuthContext } from "./env";
import type { Container } from "../container";
import type { Logger } from "../utils/logger";

export interface AppEnv {
  Bindings: Env;
  Variables: {
    services: Container;
    auth: AuthContext;
    logger: Logger;
    requestId: string;
  };
}
