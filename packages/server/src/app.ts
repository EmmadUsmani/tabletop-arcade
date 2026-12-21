import type { HealthStatus } from "@tabletop-arcade/shared";
import { Hono } from "hono";

export function createApp() {
  const app = new Hono();

  app.get("/healthz", (context) =>
    context.json({ status: "ok" } satisfies HealthStatus),
  );

  return app;
}
