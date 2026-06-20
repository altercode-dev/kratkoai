import { Hono } from "hono";
import { Env, AuthContext } from "../types/env";
import { getLastUpdate } from "../services/chats";

const stream = new Hono<{ Bindings: Env; Variables: { auth: AuthContext } }>();

stream.get("/", async (c) => {
  const auth = c.get("auth");
  const lastUpdate = await getLastUpdate(c.env, auth.orgId);
  return c.json({ lastUpdate });
});

export default stream;
