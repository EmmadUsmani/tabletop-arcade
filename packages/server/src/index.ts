import { fileURLToPath } from "node:url";
import { serveStatic, upgradeWebSocket, websocket } from "@hono/bun";
import {
  debugPath,
  debugWebSocketPath,
  serverMessageSchema,
  webSocketPath,
} from "@tabletop-arcade/shared";
import { createApp } from "./app";
import { RoomDirectory } from "./rooms";
import { createArcadeTransport } from "./transport";

const client = new URL("../../client/dist/", import.meta.url);
if (!(await Bun.file(new URL("index.html", client)).exists())) {
  throw new Error("The client build is missing. Run bun run build first.");
}

const app = createApp();
const sockets = [
  [webSocketPath, createArcadeTransport()],
  [debugWebSocketPath, createArcadeTransport(new RoomDirectory("debug"))],
] as const;

for (const [path, connect] of sockets) {
  app.get(
    path,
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
}

app.get(
  "/*",
  serveStatic({
    root: fileURLToPath(client),
    rewriteRequestPath: (path) =>
      path === debugPath || path === `${debugPath}/` ? "/index.html" : path,
  }),
);

Bun.serve({
  fetch: app.fetch,
  hostname: process.env.HOST ?? "0.0.0.0",
  port: process.env.PORT ?? 8000,
  websocket: { ...websocket, maxPayloadLength: 64 * 1024 },
});
