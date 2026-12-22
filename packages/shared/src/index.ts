import { z } from "zod";

export * from "./air-hockey";
export * from "./air-hockey-view";
export * from "./blackjack";
export { blackjackShoeSize, cardRanks, cardSuits } from "./blackjack-cards";
export * from "./blackjack-timeline";
export type { BlackjackView } from "./blackjack-view";
export * from "./pool-physics";
export * from "./pool-playback";
export * from "./pool-rules";
export * from "./pool-view";
export * from "./protocol";
export * from "./rooms";

export const healthStatusSchema = z.strictObject({ status: z.literal("ok") });
export type HealthStatus = z.infer<typeof healthStatusSchema>;
