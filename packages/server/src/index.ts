import { fileURLToPath } from "node:url";
import { serveStatic, upgradeWebSocket, websocket } from "@hono/bun";
import { serverMessageSchema, webSocketPath } from "@tabletop-arcade/shared";
import { createApp } from "./app";
import { createArcadeTransport } from "./transport";

const client = new URL("../../client/dist/", import.meta.url);
if (!(await Bun.file(new URL("index.html", client)).exists())) {
  throw new Error("The client build is missing. Run bun run build first.");
}

const app = createApp();
const connect = createArcadeTransport();

app.get(
  webSocketPath,
  upgradeWebSocket(() => {
    let connection: ReturnType<typeof connect>;
    return {
      onOpen: (_, socket) => {
        connection = connect((message) => {
          if (socket.readyState === 1) {
            socket.send(JSON.stringify(serverMessageSchema.parse(message)));
          }
        });
      },
      onMessage: ({ data }) => connection?.receive(data),
      onClose: () => connection?.close(),
    };
  }),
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
