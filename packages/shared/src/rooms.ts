import { z } from "zod";
import { blackjackHandCounts, blackjackSeatCount } from "./blackjack-rules";
import { blackjackViewSchema } from "./blackjack-view";
import { poolSeatCount } from "./pool-rules";
import { poolViewSchema } from "./pool-view";

export const roomCodeAlphabet = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
export const roomCodeLength = 5;
export const roomCodeSchema = z
  .string()
  .regex(new RegExp(`^[${roomCodeAlphabet}]{${roomCodeLength}}$`));
export const nicknameSchema = z.string().trim().min(1).max(24);
export const roomNameSchema = z.string().trim().min(1).max(40);
export const roomVisibilitySchema = z.enum(["public", "private"]);
export { blackjackHandCounts, blackjackSeatCount };
export const blackjackDebugSetup = { hands: 5, cpuCount: 3 } as const;
export const blackjackDebugScenarioSchema = z.enum([
  "split_hand",
  "dealer_blackjack",
  "final_hand",
]);
export type BlackjackDebugScenario = z.infer<
  typeof blackjackDebugScenarioSchema
>;
export const blackjackAutoplaySpeedSchema = z.enum(["normal", "fast"]);
export type BlackjackAutoplaySpeed = z.infer<
  typeof blackjackAutoplaySpeedSchema
>;
export const blackjackHandsSchema = z.literal(blackjackHandCounts);
export const playerIdSchema = z.uuid();
export const rejoinTokenSchema = z.uuid();
export const seatClaimSchema = z.strictObject({
  code: roomCodeSchema,
  token: rejoinTokenSchema,
});

export const poolRoomSettingsSchema = z.strictObject({
  name: roomNameSchema,
  visibility: roomVisibilitySchema,
});
export const roomSettingsSchema = poolRoomSettingsSchema.extend({
  hands: blackjackHandsSchema,
  autoStand: z.boolean().default(false),
});

const cpuPersonalitySchema = z.enum(["cautious", "balanced", "bold"]);
export type CpuPersonality = z.infer<typeof cpuPersonalitySchema>;
export const cpuPersonalityLabels: Record<CpuPersonality, string> = {
  cautious: "Cautious",
  balanced: "Balanced",
  bold: "Bold",
};

const playerFields = { id: playerIdSchema, nickname: nicknameSchema };
const humanPlayerSchema = z.strictObject({
  ...playerFields,
  kind: z.literal("human"),
  connected: z.boolean(),
});
const roomPlayerSchema = z.discriminatedUnion("kind", [
  humanPlayerSchema,
  z.strictObject({
    ...playerFields,
    kind: z.literal("cpu"),
    personality: cpuPersonalitySchema.default("balanced"),
  }),
]);

const roomFields = {
  code: roomCodeSchema,
  name: roomNameSchema,
  status: z.enum(["waiting", "playing", "finished"]),
};

export const roomGameSchema = z.enum(["blackjack", "pool"]);
export const roomGameLabels = { blackjack: "Blackjack", pool: "Pool" } as const;
export const roomListingSchema = z.discriminatedUnion("game", [
  z.strictObject({
    ...roomFields,
    game: z.literal("blackjack"),
    seatsTaken: z.int().min(0).max(blackjackSeatCount),
    seatCount: z.literal(blackjackSeatCount),
  }),
  z.strictObject({
    ...roomFields,
    game: z.literal("pool"),
    seatsTaken: z.int().min(0).max(poolSeatCount.max),
    seatCount: z.literal(poolSeatCount.max),
  }),
]);

const snapshotFields = {
  ...roomFields,
  hostId: playerIdSchema,
};

export const roomSnapshotSchema = z.discriminatedUnion("game", [
  z.strictObject({
    ...snapshotFields,
    ...roomSettingsSchema.shape,
    game: z.literal("blackjack"),
    players: z.array(roomPlayerSchema).min(1).max(blackjackSeatCount),
    blackjack: blackjackViewSchema.nullable(),
    debugAutoplay: z.boolean().optional(),
    debugAutoplaySpeed: blackjackAutoplaySpeedSchema.optional(),
  }),
  z.strictObject({
    ...snapshotFields,
    ...poolRoomSettingsSchema.shape,
    game: z.literal("pool"),
    players: z.array(humanPlayerSchema).min(1).max(poolSeatCount.max),
    pool: poolViewSchema.nullable(),
  }),
]);

export type RoomGame = z.infer<typeof roomGameSchema>;
export type RoomListing = z.infer<typeof roomListingSchema>;
export type RoomPlayer = z.infer<typeof roomPlayerSchema>;
export type PoolRoomSettings = z.infer<typeof poolRoomSettingsSchema>;
export type RoomSettings = z.infer<typeof roomSettingsSchema>;
export type RoomSnapshot = z.infer<typeof roomSnapshotSchema>;
export type BlackjackRoomSnapshot = Extract<
  RoomSnapshot,
  { game: "blackjack" }
>;
export type PoolRoomSnapshot = Extract<RoomSnapshot, { game: "pool" }>;
export type SeatClaim = z.infer<typeof seatClaimSchema>;
