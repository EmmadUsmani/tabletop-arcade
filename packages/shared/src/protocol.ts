import { z } from "zod";
import { airHockeyFrameSchema, airHockeyVectorSchema } from "./air-hockey-view";
import {
  blackjackActionSchema,
  blackjackBetSchema,
  blackjackRoundSchema,
} from "./blackjack-view";
import {
  poolRevisionSchema,
  poolShotSchema,
  poolVectorSchema,
} from "./pool-view";
import {
  airHockeyDebugScenarioSchema,
  airHockeyDifficultySchema,
  airHockeyRoomSettingsSchema,
  blackjackDebugScenarioSchema,
  debugAutoplaySpeedSchema,
  emoteSchema,
  nicknameSchema,
  passengerSchema,
  playerIdSchema,
  poolDebugScenarioSchema,
  poolRoomSettingsSchema,
  rejoinTokenSchema,
  roomCodeSchema,
  roomListingSchema,
  roomSettingsSchema,
  roomSnapshotSchema,
  seatClaimSchema,
  soloSettingsSchema,
  tableRoomSettingsSchema,
} from "./rooms";

export const webSocketPath = "/ws";
export const debugPath = "/debug";
export const debugWebSocketPath = `${debugPath}/ws`;

const requestIdSchema = z.int().positive();

export const requestReferenceSchema = z.object({ requestId: requestIdSchema });

const createRoomFields = {
  type: z.literal("create_room"),
  requestId: requestIdSchema,
  nickname: nicknameSchema,
  look: passengerSchema.optional(),
};

const createDebugRoomFields = {
  type: z.literal("create_debug_room"),
  requestId: requestIdSchema,
  fastMotion: z.boolean().optional(),
};

export const clientMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({ type: z.literal("heartbeat"), requestId: requestIdSchema }),
  z.strictObject({ type: z.literal("list_rooms"), requestId: requestIdSchema }),
  z.strictObject({
    type: z.literal("create_solo_room"),
    requestId: requestIdSchema,
    nickname: nicknameSchema,
    look: passengerSchema.optional(),
    settings: soloSettingsSchema,
  }),
  z.discriminatedUnion("game", [
    z.strictObject({
      ...createDebugRoomFields,
      game: z.literal("blackjack"),
      autoStand: roomSettingsSchema.shape.autoStand,
    }),
    z.strictObject({
      ...createDebugRoomFields,
      game: z.literal("pool"),
      mode: z.enum(["8-ball", "9-ball"]).default("8-ball"),
    }),
    z.strictObject({ ...createDebugRoomFields, game: z.literal("air_hockey") }),
  ]),
  z.strictObject({
    type: z.literal("set_debug_autoplay"),
    requestId: requestIdSchema,
    enabled: z.boolean(),
    speed: debugAutoplaySpeedSchema.optional(),
  }),
  z.strictObject({
    type: z.literal("load_debug_blackjack_scenario"),
    requestId: requestIdSchema,
    scenario: blackjackDebugScenarioSchema,
  }),
  z.strictObject({
    type: z.literal("load_debug_pool_scenario"),
    requestId: requestIdSchema,
    scenario: poolDebugScenarioSchema,
  }),
  z.strictObject({
    type: z.literal("load_debug_air_hockey_scenario"),
    requestId: requestIdSchema,
    scenario: airHockeyDebugScenarioSchema,
  }),
  z.discriminatedUnion("game", [
    z.strictObject({
      ...createRoomFields,
      game: z.literal("blackjack"),
      ...roomSettingsSchema.shape,
    }),
    z.strictObject({
      ...createRoomFields,
      game: z.literal("pool"),
      ...poolRoomSettingsSchema.shape,
    }),
    z.strictObject({
      ...createRoomFields,
      game: z.literal("air_hockey"),
      ...airHockeyRoomSettingsSchema.shape,
    }),
  ]),
  z.strictObject({
    type: z.literal("join_room"),
    requestId: requestIdSchema,
    nickname: nicknameSchema,
    look: passengerSchema.optional(),
    code: roomCodeSchema,
  }),
  z.strictObject({
    type: z.literal("rejoin_room"),
    requestId: requestIdSchema,
    ...seatClaimSchema.shape,
  }),
  z.strictObject({ type: z.literal("leave_room"), requestId: requestIdSchema }),
  z.strictObject({
    type: z.literal("update_room_settings"),
    requestId: requestIdSchema,
    ...roomSettingsSchema.shape,
    autoStand: roomSettingsSchema.shape.autoStand.unwrap().optional(),
  }),
  z.strictObject({
    type: z.literal("update_pool_room_settings"),
    requestId: requestIdSchema,
    ...tableRoomSettingsSchema.shape,
    aimGuide: z.boolean().optional(),
  }),
  z.strictObject({
    type: z.literal("update_air_hockey_room_settings"),
    requestId: requestIdSchema,
    ...tableRoomSettingsSchema.shape,
    difficulty: airHockeyDifficultySchema.optional(),
  }),
  z.strictObject({ type: z.literal("add_cpu"), requestId: requestIdSchema }),
  z.strictObject({ type: z.literal("play_again"), requestId: requestIdSchema }),
  z.strictObject({
    type: z.literal("emote"),
    requestId: requestIdSchema,
    emote: emoteSchema,
  }),
  z.strictObject({
    type: z.literal("remove_cpu"),
    requestId: requestIdSchema,
    playerId: playerIdSchema,
  }),
  z.strictObject({
    type: z.literal("start_blackjack"),
    requestId: requestIdSchema,
  }),
  z.strictObject({
    type: z.literal("blackjack_bet"),
    requestId: requestIdSchema,
    round: blackjackRoundSchema,
    bet: blackjackBetSchema,
  }),
  z.strictObject({
    type: z.literal("blackjack_act"),
    requestId: requestIdSchema,
    turnId: z.int().positive(),
    action: blackjackActionSchema,
  }),
  z.strictObject({
    type: z.literal("blackjack_next_round"),
    requestId: requestIdSchema,
    round: blackjackRoundSchema,
  }),
  z.strictObject({
    type: z.literal("start_air_hockey"),
    requestId: requestIdSchema,
  }),
  z.strictObject({
    type: z.literal("air_hockey_move"),
    requestId: requestIdSchema,
    rally: z.int().nonnegative(),
    target: airHockeyVectorSchema,
    push: z.literal(true).optional(),
  }),
  z.strictObject({ type: z.literal("start_pool"), requestId: requestIdSchema }),
  z.strictObject({
    type: z.literal("pool_aim"),
    requestId: requestIdSchema,
    revision: poolRevisionSchema,
    shot: poolShotSchema.nullable(),
  }),
  z.strictObject({
    type: z.literal("pool_place_cue"),
    requestId: requestIdSchema,
    revision: poolRevisionSchema,
    position: poolVectorSchema,
  }),
  z.strictObject({
    type: z.literal("pool_shoot"),
    requestId: requestIdSchema,
    revision: poolRevisionSchema,
    shot: poolShotSchema,
  }),
]);

const roomErrorSchema = z.enum([
  "invalid_message",
  "already_seated",
  "room_not_found",
  "room_full",
  "seat_unavailable",
  "host_only",
  "room_already_playing",
  "cpu_not_found",
  "blackjack_seats_not_ready",
  "blackjack_action_unavailable",
  "pool_seats_not_ready",
  "pool_action_unavailable",
  "air_hockey_seats_not_ready",
  "air_hockey_action_unavailable",
]);

export const serverMessageSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("heartbeat_ack"),
    requestId: requestIdSchema,
    serverTime: z.int().nonnegative(),
  }),
  z.strictObject({
    type: z.literal("error"),
    requestId: requestIdSchema.nullable(),
    code: roomErrorSchema,
  }),
  z.strictObject({
    type: z.literal("rooms_listed"),
    requestId: requestIdSchema.nullable(),
    rooms: z.array(roomListingSchema),
  }),
  z.strictObject({
    type: z.literal("room_entered"),
    requestId: requestIdSchema,
    room: roomSnapshotSchema,
    playerId: playerIdSchema,
    token: rejoinTokenSchema,
  }),
  z.strictObject({
    type: z.literal("room_updated"),
    requestId: requestIdSchema.nullable(),
    room: roomSnapshotSchema,
  }),
  z.strictObject({
    type: z.literal("air_hockey_frame"),
    requestId: z.null(),
    code: roomCodeSchema,
    frame: airHockeyFrameSchema,
  }),
  z.strictObject({
    type: z.literal("player_emoted"),
    requestId: requestIdSchema.nullable(),
    code: roomCodeSchema,
    playerId: playerIdSchema,
    emote: emoteSchema,
  }),
  z.strictObject({
    type: z.literal("air_hockey_move_ack"),
    requestId: requestIdSchema,
  }),
  z.strictObject({
    type: z.literal("pool_aim_ack"),
    requestId: requestIdSchema,
  }),
  z.strictObject({
    type: z.literal("pool_aim_updated"),
    requestId: z.null(),
    code: roomCodeSchema,
    revision: poolRevisionSchema,
    shot: poolShotSchema.nullable(),
  }),
  z.strictObject({ type: z.literal("room_left"), requestId: requestIdSchema }),
  z.strictObject({ type: z.literal("seat_replaced"), requestId: z.null() }),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ServerMessage = z.infer<typeof serverMessageSchema>;
export type RoomError = z.infer<typeof roomErrorSchema>;

export function decodeWebSocketJson(frame: unknown): unknown {
  if (typeof frame !== "string") return undefined;

  try {
    return JSON.parse(frame);
  } catch {
    return undefined;
  }
}
