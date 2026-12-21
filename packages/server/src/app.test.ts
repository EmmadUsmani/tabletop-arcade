import { healthStatusSchema } from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { createApp } from "./app";

describe("HTTP app", () => {
  const app = createApp();

  it("reports readiness as JSON", async () => {
    const response = await app.request("/healthz");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(healthStatusSchema.parse(await response.json())).toEqual({
      status: "ok",
    });
  });

  it("returns 404 for an unknown route", async () => {
    const response = await app.request("/missing");

    expect(response.status).toBe(404);
  });
});
