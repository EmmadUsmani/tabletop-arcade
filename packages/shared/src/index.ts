import { z } from "zod";

export * from "./blackjack";
export * from "./protocol";
export * from "./rooms";

export const healthStatusSchema = z.strictObject({ status: z.literal("ok") });
export type HealthStatus = z.infer<typeof healthStatusSchema>;
