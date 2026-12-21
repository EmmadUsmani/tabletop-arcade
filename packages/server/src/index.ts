import { fileURLToPath } from "node:url";
import { serveStatic } from "@hono/bun";
import { createApp } from "./app";

const client = new URL("../../client/dist/", import.meta.url);
if (!(await Bun.file(new URL("index.html", client)).exists())) {
  throw new Error("The client build is missing. Run bun run build first.");
}

const app = createApp();

app.get("/*", serveStatic({ root: fileURLToPath(client) }));

Bun.serve({
  fetch: app.fetch,
  hostname: process.env.HOST ?? "0.0.0.0",
  port: process.env.PORT ?? 8000,
});
