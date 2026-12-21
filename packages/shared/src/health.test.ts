import { describe, expect, it } from "vitest";
import { healthStatusSchema } from "./index";

describe("health status", () => {
  it("accepts the ready status", () => {
    expect(healthStatusSchema.parse({ status: "ok" })).toEqual({
      status: "ok",
    });
  });

  it("rejects malformed statuses", () => {
    expect(healthStatusSchema.safeParse({ status: "starting" }).success).toBe(
      false,
    );
    expect(healthStatusSchema.safeParse({}).success).toBe(false);
    expect(
      healthStatusSchema.safeParse({ status: "ok", detail: true }).success,
    ).toBe(false);
  });
});
