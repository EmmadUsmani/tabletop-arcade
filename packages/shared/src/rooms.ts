import { z } from "zod";
import { airHockeySeatCount } from "./air-hockey";
import { airHockeyViewSchema } from "./air-hockey-view";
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
export const poolDebugScenarioSchema = z.enum([
  "break",
  "ball_in_hand",
  "one_ball_left",
  "shot_on_8",
]);
export type PoolDebugScenario = z.infer<typeof poolDebugScenarioSchema>;
export const airHockeyDebugScenarioSchema = z.enum([
  "six_six",
  "face_off",
  "puck_in_your_half",
]);
export type AirHockeyDebugScenario = z.infer<
  typeof airHockeyDebugScenarioSchema
>;
export const debugAutoplaySpeedSchema = z.enum(["normal", "fast"]);
export type DebugAutoplaySpeed = z.infer<typeof debugAutoplaySpeedSchema>;
export const blackjackHandsSchema = z.literal(blackjackHandCounts);
export const playerIdSchema = z.uuid();
export const rejoinTokenSchema = z.uuid();
export const seatClaimSchema = z.strictObject({
  code: roomCodeSchema,
  token: rejoinTokenSchema,
});

export const tableRoomSettingsSchema = z.strictObject({
  name: roomNameSchema,
  visibility: roomVisibilitySchema,
});
export const roomSettingsSchema = tableRoomSettingsSchema.extend({
  hands: blackjackHandsSchema,
  autoStand: z.boolean().default(false),
});

/** The passengers a player can travel as. */
export const passengers = [
  "fox",
  "bear",
  "hare",
  "owl",
  "cat",
  "frog",
  "walrus",
  "mouse",
] as const;
export const passengerSchema = z.enum(passengers);
export type Passenger = z.infer<typeof passengerSchema>;
/** What each passenger is called when the computer plays them. */
export const passengerNames: Record<Passenger, string> = {
  fox: "Saffron",
  bear: "Bramble",
  hare: "Juniper",
  owl: "Mortimer",
  cat: "Domino",
  frog: "Puddle",
  walrus: "Capt. Brine",
  mouse: "Pip",
};

export const emoteSchema = z.enum(["wave", "cheer", "groan", "ponder"]);
export type Emote = z.infer<typeof emoteSchema>;

export const airHockeyDifficultySchema = z.enum(["easy", "medium", "hard"]);
export type AirHockeyDifficulty = z.infer<typeof airHockeyDifficultySchema>;

export const poolRoomSettingsSchema = tableRoomSettingsSchema.extend({
  aimGuide: z.boolean().default(true),
});
export const airHockeyRoomSettingsSchema = tableRoomSettingsSchema.extend({
  difficulty: airHockeyDifficultySchema.default("medium"),
});

const cpuPersonalitySchema = z.enum(["cautious", "balanced", "bold"]);
export type CpuPersonality = z.infer<typeof cpuPersonalitySchema>;
export const cpuPersonalityLabels: Record<CpuPersonality, string> = {
  cautious: "Cautious",
  balanced: "Balanced",
  bold: "Bold",
};

const playerFields = {
  id: playerIdSchema,
  nickname: nicknameSchema,
  look: passengerSchema.default("fox"),
};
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

export const roomGameSchema = z.enum(["blackjack", "pool", "air_hockey"]);
export const roomGameLabels = {
  blackjack: "Blackjack",
  pool: "Pool",
  air_hockey: "Air hockey",
} as const;
export const soloCpuCounts = {
  blackjack: { min: 0, max: blackjackSeatCount - 1 },
  pool: { min: poolSeatCount.min - 1, max: poolSeatCount.max - 1 },
  air_hockey: { min: airHockeySeatCount - 1, max: airHockeySeatCount - 1 },
} as const;

export const soloSettingsSchema = z.discriminatedUnion("game", [
  z.strictObject({
    game: z.literal("blackjack"),
    cpuCount: z
      .int()
      .min(soloCpuCounts.blackjack.min)
      .max(soloCpuCounts.blackjack.max),
    hands: blackjackHandsSchema,
    autoStand: roomSettingsSchema.shape.autoStand,
  }),
  z.strictObject({
    game: z.literal("pool"),
    cpuCount: z.int().min(soloCpuCounts.pool.min).max(soloCpuCounts.pool.max),
    aimGuide: poolRoomSettingsSchema.shape.aimGuide,
  }),
  z.strictObject({
    game: z.literal("air_hockey"),
    cpuCount: z.literal(soloCpuCounts.air_hockey.min),
    difficulty: airHockeyRoomSettingsSchema.shape.difficulty,
  }),
]);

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
  z.strictObject({
    ...roomFields,
    game: z.literal("air_hockey"),
    seatsTaken: z.int().min(0).max(airHockeySeatCount),
    seatCount: z.literal(airHockeySeatCount),
  }),
]);

const snapshotFields = {
  ...roomFields,
  hostId: playerIdSchema,
  solo: z.literal(true).optional(),
  debugAutoplay: z.boolean().optional(),
  debugAutoplaySpeed: debugAutoplaySpeedSchema.optional(),
};

export const roomSnapshotSchema = z.discriminatedUnion("game", [
  z.strictObject({
    ...snapshotFields,
    ...roomSettingsSchema.shape,
    game: z.literal("blackjack"),
    players: z.array(roomPlayerSchema).min(1).max(blackjackSeatCount),
    blackjack: blackjackViewSchema.nullable(),
  }),
  z.strictObject({
    ...snapshotFields,
    ...poolRoomSettingsSchema.shape,
    game: z.literal("pool"),
    players: z.array(roomPlayerSchema).min(1).max(poolSeatCount.max),
    pool: poolViewSchema.nullable(),
  }),
  z.strictObject({
    ...snapshotFields,
    ...airHockeyRoomSettingsSchema.shape,
    game: z.literal("air_hockey"),
    players: z.array(roomPlayerSchema).min(1).max(airHockeySeatCount),
    airHockey: airHockeyViewSchema.nullable(),
  }),
]);

export type RoomGame = z.infer<typeof roomGameSchema>;
export type RoomListing = z.infer<typeof roomListingSchema>;
export type RoomPlayer = z.infer<typeof roomPlayerSchema>;
export type TableRoomSettings = z.infer<typeof tableRoomSettingsSchema>;
export type PoolRoomSettings = z.infer<typeof poolRoomSettingsSchema>;
export type AirHockeyRoomSettings = z.infer<typeof airHockeyRoomSettingsSchema>;
export type RoomSettings = z.infer<typeof roomSettingsSchema>;
export type RoomSnapshot = z.infer<typeof roomSnapshotSchema>;
export type BlackjackRoomSnapshot = Extract<
  RoomSnapshot,
  { game: "blackjack" }
>;
export type PoolRoomSnapshot = Extract<RoomSnapshot, { game: "pool" }>;
export type SeatClaim = z.infer<typeof seatClaimSchema>;
export type AirHockeyRoomSnapshot = Extract<
  RoomSnapshot,
  { game: "air_hockey" }
>;
