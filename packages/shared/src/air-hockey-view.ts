import { z } from "zod";
import { type AirHockeyFrame, airHockeyWinningScore } from "./air-hockey";

export const airHockeyVectorSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
});
const seatIndex = z.literal([0, 1]);
const score = z.int().min(0).max(airHockeyWinningScore);
export const airHockeyFrameSchema: z.ZodType<AirHockeyFrame> = z.strictObject({
  tick: z.int().nonnegative(),
  rally: z.int().nonnegative(),
  puck: airHockeyVectorSchema,
  velocity: airHockeyVectorSchema,
  mallets: z.tuple([airHockeyVectorSchema, airHockeyVectorSchema]).readonly(),
  score: z.tuple([score, score]).readonly(),
  serveTicks: z.int().nonnegative(),
  lastGoal: seatIndex.nullable(),
  winner: seatIndex.nullable(),
});

const seat = z.strictObject({
  id: z.uuid(),
  nickname: z.string().trim().min(1).max(24),
});
export const airHockeyViewSchema = z.strictObject({
  seats: z.tuple([seat, seat]).readonly(),
  frame: airHockeyFrameSchema,
});
export type AirHockeyView = z.infer<typeof airHockeyViewSchema>;
