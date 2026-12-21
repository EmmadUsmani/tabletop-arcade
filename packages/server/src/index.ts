import { fileURLToPath } from "node:url";
import { serveStatic, upgradeWebSocket, websocket } from "@hono/bun";
import { serverMessageSchema, webSocketPath } from "@tabletop-arcade/shared";
import { createApp } from "./app";
import { replyToClientMessage } from "./transport";

const client = new URL("../../client/dist/", import.meta.url);
if (!(await Bun.file(new URL("index.html", client)).exists())) {
  throw new Error("The client build is missing. Run bun run build first.");
}

const app = createApp();

app.get(
  webSocketPath,
  upgradeWebSocket(() => ({
    onMessage: ({ data }, socket) => {
      const reply = serverMessageSchema.parse(replyToClientMessage(data));
      socket.send(JSON.stringify(reply));
    },
  })),
  (context) =>
    context.text("WebSocket upgrade required", 426, { Upgrade: "websocket" }),
);
app.get("/*", serveStatic({ root: fileURLToPath(client) }));

Bun.serve({
  fetch: app.fetch,
  hostname: process.env.HOST ?? "0.0.0.0",
  port: process.env.PORT ?? 8000,
  websocket: { ...websocket, maxPayloadLength: 64 * 1024 },
});
