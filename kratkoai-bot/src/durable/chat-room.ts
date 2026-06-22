import { DurableObject } from "cloudflare:workers";

export interface Env {
  CHAT_ROOM: DurableObjectNamespace;
}

export class ChatRoom extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);

    this.ctx.setWebSocketAutoResponse(
      new WebSocketRequestResponsePair("ping", "pong"),
    );
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/broadcast") {
      const message = await request.text();
      this.broadcast(message);
      return new Response("OK");
    }

    const webSocketPair = new WebSocketPair();
    const [client, server] = Object.values(webSocketPair);

    this.ctx.acceptWebSocket(server, ["chat-room"]);

    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: ArrayBuffer | string) {
    const data = typeof message === "string" ? message : new TextDecoder().decode(message);

    for (const connectedWs of this.ctx.getWebSockets("chat-room")) {
      if (connectedWs !== ws && connectedWs.readyState === WebSocket.OPEN) {
        connectedWs.send(data);
      }
    }
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string, wasClean: boolean) {
    ws.close(code, reason);
  }

  broadcast(message: string) {
    for (const connectedWs of this.ctx.getWebSockets("chat-room")) {
      if (connectedWs.readyState === WebSocket.OPEN) {
        connectedWs.send(message);
      }
    }
  }
}
