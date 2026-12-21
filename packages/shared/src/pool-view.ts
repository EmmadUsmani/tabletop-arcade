import { z } from "zod";
import { poolPlaybackSchema } from "./pool-playback";
import { poolFouls, poolSeatCount } from "./pool-rules";

export const poolRevisionSchema = z.int().nonnegative();
export const poolVectorSchema = z.strictObject({
  x: z.number(),
  y: z.number(),
});

export const poolShotSchema = z.strictObject({
  direction: poolVectorSchema.refine(({ x, y }) => x !== 0 || y !== 0),
  power: z.number().gt(0).lte(1),
  tipOffset: poolVectorSchema.refine(({ x, y }) => x * x + y * y <= 1),
});

const ballNumber = z.int().min(0).max(15);
const playerId = z.uuid();
const poolFoul = z.enum(poolFouls);

export const poolRecentTurnLimit = 3;

export const poolShotSummarySchema = z.strictObject({
  revision: poolRevisionSchema,
  shooter: z.string(),
  firstContact: z
    .strictObject({ number: ballNumber, legal: z.boolean() })
    .nullable(),
  pocketed: z.array(ballNumber).max(16).readonly(),
  fouls: z.array(poolFoul).max(poolFoul.options.length).readonly(),
  groups: z.string().optional(),
  next: z.string(),
});

export type PoolShotSummary = z.infer<typeof poolShotSummarySchema>;

export const poolViewSchema = z.strictObject({
  revision: poolRevisionSchema,
  aim: poolShotSchema.optional(),
  playback: poolPlaybackSchema.optional(),
  shotSummary: poolShotSummarySchema.optional(),
  recentTurns: z
    .array(poolShotSummarySchema)
    .max(poolRecentTurnLimit)
    .readonly()
    .default([]),
  state: z.strictObject({
    mode: z.enum(["8-ball", "9-ball"]),
    playerIds: z.array(playerId).min(1).max(poolSeatCount.max).readonly(),
    turnId: playerId.nullable(),
    winnerId: playerId.nullable(),
    balls: z
      .array(
        z.strictObject({
          number: ballNumber,
          position: poolVectorSchema,
          velocity: poolVectorSchema,
          spin: poolVectorSchema.extend({ z: z.number() }),
          orientation: poolVectorSchema
            .extend({ z: z.number(), w: z.number() })
            .optional(),
        }),
      )
      .max(16)
      .readonly(),
    isBreak: z.boolean(),
    ballInHand: z.boolean(),
    solidsPlayerId: playerId.nullable(),
    lastShot: z
      .strictObject({
        shooterId: playerId,
        firstContact: ballNumber.nullable(),
        pocketed: z.array(ballNumber).max(16).readonly(),
        fouls: z.array(poolFoul).max(poolFoul.options.length).readonly(),
      })
      .nullable(),
  }),
});

export type PoolView = z.infer<typeof poolViewSchema>;
