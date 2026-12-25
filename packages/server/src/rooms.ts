import { randomInt } from "node:crypto";
import {
  type AirHockeyRoomSettings,
  type AirHockeyRoomSnapshot,
  airHockeySeatCount,
  airHockeyStepMs,
  type BlackjackRoomSnapshot,
  blackjackDebugSetup,
  blackjackSeatCount,
  type ClientMessage,
  type CpuPersonality,
  createPoolGame,
  type PoolPlayback,
  type PoolRoomSnapshot,
  type PoolShot,
  type PoolShotSummary,
  type PoolState,
  type PoolView,
  placePoolCueBall,
  poolRecentTurnLimit,
  poolSeatCount,
  type RoomError,
  type RoomListing,
  type RoomPlayer,
  type RoomSettings,
  type RoomSnapshot,
  recordPoolShot,
  roomCodeAlphabet,
  roomCodeLength,
  roomGameLabels,
  type ServerMessage,
  passengerNames,
  passengers,
  type Passenger,
  type PoolRoomSettings,
} from "@tabletop-arcade/shared";
import { RoomAirHockey } from "./air-hockey";
import { type BlackjackRequest, RoomBlackjack } from "./blackjack";
import {
  choosePoolCpuPlacement,
  choosePoolCpuShot,
  poolCpuThinkMs,
} from "./pool-cpu";
import { createPoolDebugScenario } from "./pool-debug";
import { poolNextTurnText, summarizePoolShot } from "./pool-summary";

const roomGraceMs = 60_000;
// The backswing: the cue draws back and comes through in this time, so the
// ball leaves on contact.
const poolCameraFlightMs = 420;
const poolCameraHoldMs = 60;
const fastPoolCameraFlightMs = 200;
const fastPoolCameraHoldMs = 40;
const poolSummaryMs = 2_500;
const fastPoolSummaryMs = 800;
const poolAimIntervalMs = 65;
const emoteIntervalMs = 700;
const roomCapacity = {
  blackjack: blackjackSeatCount,
  pool: poolSeatCount.max,
  air_hockey: airHockeySeatCount,
} as const;
const cpuPersonalities: readonly CpuPersonality[] = [
  "cautious",
  "balanced",
  "bold",
];

type HumanSeat = Extract<RoomPlayer, { kind: "human" }> & { token: string };
type Seat = HumanSeat | Extract<RoomPlayer, { kind: "cpu" }>;
type PendingPoolShot = PoolPlayback & {
  state: PoolState;
  summary: PoolShotSummary;
  summaryMs: number;
  showingSummary?: true;
};
type PoolRoom = Omit<PoolRoomSnapshot, "hostId" | "players" | "pool"> & {
  players: Seat[];
  pool?: Omit<PoolView, "playback" | "shotSummary"> & {
    pending?: PendingPoolShot;
    lastAimAt?: number;
    queuedAim?: { connection: RoomConnection; shot: PoolShot | null };
  };
  fastMotion?: boolean;
};
type Room =
  | (Omit<BlackjackRoomSnapshot, "hostId" | "players" | "blackjack"> & {
      players: Seat[];
      blackjack?: RoomBlackjack;
    })
  | PoolRoom
  | (Omit<AirHockeyRoomSnapshot, "hostId" | "players" | "airHockey"> & {
      players: Seat[];
      airHockey?: RoomAirHockey;
    });
type RoomSetup =
  | ({ game: "blackjack" } & RoomSettings)
  | ({ game: "pool" } & PoolRoomSettings)
  | ({ game: "air_hockey" } & AirHockeyRoomSettings);
type RoomRequest = Exclude<ClientMessage, { type: "heartbeat" }>;
type DebugControlRequest = Extract<
  RoomRequest,
  { type: "set_debug_autoplay" | `load_debug_${string}_scenario` }
>;
type PoolRequest = Extract<
  RoomRequest,
  { type: "pool_place_cue" | "pool_shoot" }
>;
type HostRequest = Extract<
  RoomRequest,
  {
    type:
      | "update_room_settings"
      | "update_pool_room_settings"
      | "update_air_hockey_room_settings"
      | "play_again"
      | "add_cpu"
      | "remove_cpu"
      | "start_blackjack"
      | "start_pool"
      | "start_air_hockey";
  }
>;

export interface RoomStore {
  get(code: string): Room | undefined;
  save(room: Room): void;
  delete(code: string): void;
  list(): Iterable<Room>;
}

export class MemoryRoomStore implements RoomStore {
  private rooms = new Map<string, Room>();

  get(code: string) {
    return this.rooms.get(code);
  }

  save(room: Room) {
    this.rooms.set(room.code, room);
  }

  delete(code: string) {
    this.rooms.delete(code);
  }

  list() {
    return this.rooms.values();
  }
}

export interface RoomConnection {
  send(message: ServerMessage): void;
  seat?: { code: string; playerId: string };
}

type RoomReply = { connection: RoomConnection; requestId?: number };

function createRoomCode() {
  return Array.from({ length: roomCodeLength }, () =>
    roomCodeAlphabet.charAt(randomInt(roomCodeAlphabet.length)),
  ).join("");
}

/** Gives a player the passenger they asked for, or the next one still free. */
function chooseLook(taken: readonly { look: Passenger }[], wanted?: Passenger) {
  const free = (look: Passenger) => !taken.some((seat) => seat.look === look);
  if (wanted && free(wanted)) return wanted;
  const start = randomInt(passengers.length);
  for (let step = 0; step < passengers.length; step++) {
    const look = passengers[(start + step) % passengers.length];
    if (look && free(look)) return look;
  }
  return wanted ?? "fox";
}

function createHuman(nickname: string, look: Passenger): HumanSeat {
  return {
    id: crypto.randomUUID(),
    token: crypto.randomUUID(),
    nickname,
    look,
    kind: "human",
    connected: true,
  };
}

function createCpu(
  seats: readonly Seat[],
  personality?: CpuPersonality,
  id: string = crypto.randomUUID(),
): Extract<Seat, { kind: "cpu" }> {
  const number = seats.filter(({ kind }) => kind === "cpu").length + 1;
  const look = chooseLook(seats);
  return {
    id,
    nickname: passengerNames[look],
    look,
    kind: "cpu",
    personality:
      personality ??
      cpuPersonalities[(number - 1) % cpuPersonalities.length] ??
      "balanced",
  };
}

function createAirHockeyGame(
  players: readonly Seat[],
  fastMotion: boolean,
  difficulty: AirHockeyRoomSettings["difficulty"],
) {
  const [first, second] = players;
  if (!first || !second) throw new Error("Air hockey requires two seats");
  return new RoomAirHockey(
    [
      { id: first.id, nickname: first.nickname },
      { id: second.id, nickname: second.nickname },
    ],
    fastMotion,
    first.kind === "cpu" ? 0 : second.kind === "cpu" ? 1 : undefined,
    difficulty,
  );
}

function startGame(room: Room, fastMotion: boolean) {
  switch (room.game) {
    case "blackjack":
      room.blackjack = new RoomBlackjack(room.players, room.hands, {
        fastMotion,
        autoStand: room.autoStand,
      });
      break;
    case "pool":
      room.fastMotion = fastMotion;
      room.pool = {
        revision: 0,
        state: createPoolGame(room.players.map(({ id }) => id)),
        recentTurns: [],
      };
      break;
    case "air_hockey":
      room.airHockey = createAirHockeyGame(
        room.players,
        fastMotion,
        room.difficulty,
      );
      break;
  }
  room.status = "playing";
}

function findHost(room: Room) {
  const players: Seat[] = room.players;
  return players.find((player) => player.kind === "human");
}

function publicHuman({ id, nickname, look, kind, connected }: HumanSeat) {
  return { id, nickname, look, kind, connected };
}

function publicSeat(player: Seat): RoomPlayer {
  return player.kind === "human" ? publicHuman(player) : player;
}

function poolSnapshot(pool: PoolRoom["pool"]) {
  if (!pool) return null;
  const { revision, state, pending, aim, recentTurns } = pool;
  const view: PoolView = { revision, state, recentTurns };
  if (aim) view.aim = aim;
  if (pending) {
    view.shotSummary = pending.summary;
    if (pending.showingSummary) {
      view.state = pending.state;
    } else {
      view.playback = {
        frames: pending.frames,
        durationMs: pending.durationMs,
        cameraSettlesAt: pending.cameraSettlesAt,
        startsAt: pending.startsAt,
      };
    }
  }
  return view;
}

function withdrawPoolPlayer(state: PoolState, playerId: string): PoolState {
  if (state.winnerId !== null) return state;
  const index = state.playerIds.indexOf(playerId);
  const playerIds = state.playerIds.filter((id) => id !== playerId);
  const winnerId = playerIds.length === 1 ? (playerIds[0] ?? null) : null;
  const turnId = winnerId
    ? null
    : state.turnId === playerId
      ? (playerIds[index % playerIds.length] ?? null)
      : state.turnId;
  return { ...state, playerIds, turnId, winnerId };
}

function snapshot(room: Room, host: HumanSeat): RoomSnapshot {
  const common = {
    code: room.code,
    name: room.name,
    status: room.status,
    visibility: room.visibility,
    hostId: host.id,
    ...(room.solo && { solo: room.solo }),
    ...(room.debugAutoplay !== undefined && {
      debugAutoplay: room.debugAutoplay,
      debugAutoplaySpeed: room.debugAutoplaySpeed,
    }),
  };
  if (room.game === "pool") {
    return {
      ...common,
      game: room.game,
      aimGuide: room.aimGuide,
      pool: poolSnapshot(room.pool),
      players: room.players.map(publicSeat),
    };
  }
  if (room.game === "air_hockey") {
    return {
      ...common,
      game: room.game,
      difficulty: room.difficulty,
      airHockey: room.airHockey?.view ?? null,
      players: room.players.map(publicSeat),
    };
  }
  return {
    ...common,
    game: room.game,
    hands: room.hands,
    autoStand: room.autoStand,
    blackjack: room.blackjack?.view ?? null,
    players: room.players.map(publicSeat),
  };
}

export class RoomDirectory {
  private browsers = new Set<RoomConnection>();
  private seated = new Map<string, RoomConnection>();
  private seatTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private emptyTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private blackjackTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private poolTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private airHockeyTimers = new Map<string, ReturnType<typeof setInterval>>();
  private emotedAt = new Map<string, number>();

  constructor(
    private scope: "regular" | "debug" = "regular",
    private store: RoomStore = new MemoryRoomStore(),
    private graceMs = roomGraceMs,
    private fastMotion = false,
  ) {}

  receive(connection: RoomConnection, request: RoomRequest) {
    const { requestId } = request;
    const fail = (code: RoomError) => {
      connection.send({ type: "error", requestId, code });
    };

    if (request.type === "list_rooms") {
      if (this.scope === "debug") return fail("invalid_message");
      this.browsers.add(connection);
      connection.send({ type: "rooms_listed", requestId, rooms: this.list() });
      return;
    }

    if (request.type === "leave_room") {
      this.leave(connection);
      connection.send({ type: "room_left", requestId });
      return;
    }

    if (request.type === "emote") {
      const seat = connection.seat;
      const room = seat && this.store.get(seat.code);
      if (!seat || !room) return fail("invalid_message");
      const now = performance.now();
      const recent =
        now - (this.emotedAt.get(seat.playerId) ?? -Infinity) < emoteIntervalMs;
      if (!recent) this.emotedAt.set(seat.playerId, now);
      for (const { id } of recent ? [{ id: seat.playerId }] : room.players) {
        const listener = this.seated.get(id);
        listener?.send({
          type: "player_emoted",
          requestId: listener === connection ? requestId : null,
          code: room.code,
          playerId: seat.playerId,
          emote: request.emote,
        });
      }
      return;
    }

    if (
      request.type === "set_debug_autoplay" ||
      request.type === "load_debug_blackjack_scenario" ||
      request.type === "load_debug_pool_scenario" ||
      request.type === "load_debug_air_hockey_scenario"
    ) {
      const error = this.controlDebugRoom(connection, request);
      if (error) fail(error);
      return;
    }

    if (
      request.type === "update_room_settings" ||
      request.type === "update_pool_room_settings" ||
      request.type === "update_air_hockey_room_settings" ||
      request.type === "play_again" ||
      request.type === "add_cpu" ||
      request.type === "remove_cpu" ||
      request.type === "start_blackjack" ||
      request.type === "start_pool" ||
      request.type === "start_air_hockey"
    ) {
      const error = this.controlRoom(connection, request);
      if (error) fail(error);
      return;
    }

    if (request.type === "air_hockey_move") {
      const seat = connection.seat;
      const room = seat && this.store.get(seat.code);
      if (
        !seat ||
        room?.game !== "air_hockey" ||
        room.status !== "playing" ||
        !this.airHockeyTimers.has(room.code) ||
        !room.airHockey?.move(
          seat.playerId,
          request.rally,
          request.target,
          request.push,
        )
      ) {
        return fail("air_hockey_action_unavailable");
      }
      connection.send({ type: "air_hockey_move_ack", requestId });
      return;
    }

    if (request.type === "pool_place_cue" || request.type === "pool_shoot") {
      const error = this.playPool(connection, request);
      if (error) fail(error);
      return;
    }

    if (request.type === "pool_aim") {
      this.updatePoolAim(connection, request.revision, request.shot);
      connection.send({ type: "pool_aim_ack", requestId });
      return;
    }

    if (
      request.type === "blackjack_bet" ||
      request.type === "blackjack_act" ||
      request.type === "blackjack_next_round"
    ) {
      const error = this.playBlackjack(connection, request);
      if (error) fail(error);
      return;
    }

    if (connection.seat) return fail("already_seated");

    switch (request.type) {
      case "create_room":
        if (this.scope !== "regular") return fail("invalid_message");
        this.createRoom(
          connection,
          request.nickname,
          request,
          requestId,
          request.look,
        );
        break;
      case "create_solo_room": {
        if (this.scope !== "regular") return fail("invalid_message");
        const { settings } = request;
        this.createRoom(
          connection,
          request.nickname,
          {
            ...settings,
            name: roomGameLabels[settings.game],
            visibility: "private",
          },
          requestId,
          request.look,
          { solo: true, cpuCount: settings.cpuCount },
        );
        break;
      }
      case "create_debug_room": {
        if (this.scope !== "debug") return fail("invalid_message");
        const settings = {
          name: `${roomGameLabels[request.game]} debug room`,
          visibility: "private" as const,
        };
        this.createRoom(
          connection,
          "Player",
          request.game === "blackjack"
            ? {
                ...settings,
                game: request.game,
                hands: blackjackDebugSetup.hands,
                autoStand: request.autoStand,
              }
            : request.game === "pool"
              ? { ...settings, game: request.game, aimGuide: true }
              : { ...settings, game: request.game, difficulty: "medium" },
          requestId,
          undefined,
          {
            solo: false,
            cpuCount:
              request.game === "blackjack"
                ? blackjackDebugSetup.cpuCount
                : request.game === "pool" && request.mode === "9-ball"
                  ? 2
                  : 1,
            fastMotion: request.fastMotion,
          },
        );
        break;
      }
      case "join_room": {
        const room = this.store.get(request.code);
        if (!room || room.solo) return fail("room_not_found");
        if (this.scope === "debug") {
          if (!findHost(room)) return fail("room_not_found");
        } else if (room.status !== "waiting") {
          return fail("room_already_playing");
        }
        if (room.debugAutoplay !== undefined && room.game !== "blackjack") {
          if (!room.players.some(({ kind }) => kind === "cpu"))
            return fail("room_full");
        } else if (room.players.length >= roomCapacity[room.game]) {
          return fail("room_full");
        }
        this.join(
          connection,
          room,
          request.nickname,
          requestId,
          request.look,
        );
        break;
      }
      case "rejoin_room": {
        const room = this.store.get(request.code);
        const player = room?.players.find(
          (seat) => seat.kind === "human" && seat.token === request.token,
        );
        if (!room || player?.kind !== "human") return fail("seat_unavailable");

        clearTimeout(this.seatTimers.get(player.id));
        this.seatTimers.delete(player.id);
        const previous = this.seated.get(player.id);
        if (previous) {
          previous.seat = undefined;
          previous.send({ type: "seat_replaced", requestId: null });
        }
        this.attach(connection, room, player, requestId);
        break;
      }
    }
  }

  private createRoom(
    connection: RoomConnection,
    nickname: string,
    settings: RoomSetup,
    requestId: number,
    look?: Passenger,
    quickStart?: { solo: boolean; cpuCount: number; fastMotion?: boolean },
  ) {
    let code = createRoomCode();
    while (this.store.get(code)) code = createRoomCode();

    const host = createHuman(nickname, chooseLook([], look));
    const common = {
      code,
      name: settings.name,
      visibility: settings.visibility,
      status: "waiting" as const,
      players: [host],
    };
    const room: Room =
      settings.game === "blackjack"
        ? {
            ...common,
            game: "blackjack",
            hands: settings.hands,
            autoStand: settings.autoStand,
          }
        : settings.game === "pool"
          ? { ...common, game: "pool", aimGuide: settings.aimGuide }
          : {
              ...common,
              game: "air_hockey",
              difficulty: settings.difficulty,
            };
    if (quickStart) {
      if (quickStart.solo) {
        room.solo = true;
      } else {
        room.debugAutoplay = false;
        room.debugAutoplaySpeed = "normal";
      }
      for (let count = 0; count < quickStart.cpuCount; count++) {
        room.players.push(
          createCpu(
            room.players,
            room.game === "blackjack" ? undefined : "balanced",
          ),
        );
      }
      startGame(room, this.fastMotion || quickStart.fastMotion === true);
    }
    this.attach(connection, room, host, requestId);
    if (room.visibility === "public") this.publishListings();
    this.scheduleBlackjackMove(room);
    this.schedulePoolCpu(room);
  }

  private controlDebugRoom(
    connection: RoomConnection,
    request: DebugControlRequest,
  ): RoomError | undefined {
    if (this.scope !== "debug") return "invalid_message";
    const room = connection.seat && this.store.get(connection.seat.code);
    const host = room && findHost(room);
    if (!room || !host || this.seated.get(host.id) !== connection)
      return "host_only";
    const reply = { connection, requestId: request.requestId };

    if (request.type === "set_debug_autoplay") {
      if (room.status !== "playing") return `${room.game}_action_unavailable`;
      const speed = request.speed ?? room.debugAutoplaySpeed ?? "normal";
      room.debugAutoplay = request.enabled;
      room.debugAutoplaySpeed = speed;
      if (room.game === "blackjack") {
        room.blackjack?.setAutoplay(request.enabled, speed);
        this.publishBlackjack(room, reply);
      } else {
        if (room.game === "air_hockey")
          room.airHockey?.setAutoplay(request.enabled, speed);
        this.store.save(room);
        this.publishRoom(room, reply);
        this.schedulePoolCpu(room);
      }
      return;
    }

    switch (request.type) {
      case "load_debug_blackjack_scenario":
        if (room.game !== "blackjack" || !room.blackjack)
          return "blackjack_action_unavailable";
        room.blackjack.loadDebugScenario(
          request.scenario,
          room.players,
          host.id,
          room.hands,
        );
        room.status = "playing";
        room.debugAutoplay = false;
        this.publishBlackjack(room, reply);
        return;
      case "load_debug_pool_scenario": {
        if (room.game !== "pool" || !room.pool)
          return "pool_action_unavailable";
        const seats = room.players.filter(({ id }) => id !== host.id);
        const state = createPoolDebugScenario(request.scenario, [
          host.id,
          ...seats.map(({ id }) => id),
        ]);
        if (!state) return "pool_action_unavailable";
        this.clearPoolTimer(room.code);
        room.pool = {
          state,
          revision: room.pool.revision + 1,
          recentTurns: [],
        };
        break;
      }
      case "load_debug_air_hockey_scenario":
        if (room.game !== "air_hockey" || !room.airHockey)
          return "air_hockey_action_unavailable";
        room.airHockey.loadDebugScenario(request.scenario, host.id);
        break;
    }
    room.status = "playing";
    room.debugAutoplay = false;
    this.store.save(room);
    this.publishRoom(room, reply);
    if (room.game === "air_hockey") this.resumeAirHockey(room);
  }

  private controlRoom(
    connection: RoomConnection,
    request: HostRequest,
  ): RoomError | undefined {
    const room = connection.seat && this.store.get(connection.seat.code);
    const host = room && findHost(room);
    if (!room || !host || this.seated.get(host.id) !== connection)
      return "host_only";
    if (request.type === "play_again") {
      if (room.status !== "finished") return "room_already_playing";
      this.playAgain(room);
      this.store.save(room);
      this.publishRoom(room, { connection, requestId: request.requestId });
      if (room.visibility === "public") this.publishListings();
      this.scheduleBlackjackMove(room);
      this.schedulePoolCpu(room);
      return;
    }
    if (room.status !== "waiting") return "room_already_playing";

    const wasPublic = room.visibility === "public";
    switch (request.type) {
      case "start_air_hockey": {
        if (room.game !== "air_hockey") return "air_hockey_action_unavailable";
        const [first, second] = room.players;
        if (
          !first ||
          !second ||
          room.players.some(
            (player) => player.kind === "human" && !player.connected,
          )
        )
          return "air_hockey_seats_not_ready";
        startGame(room, this.fastMotion);
        this.resumeAirHockey(room);
        break;
      }
      case "start_pool":
        if (room.game !== "pool") return "pool_action_unavailable";
        if (
          room.players.length < poolSeatCount.min ||
          room.players.some(
            (player) => player.kind === "human" && !player.connected,
          )
        )
          return "pool_seats_not_ready";
        startGame(room, this.fastMotion);
        break;
      case "start_blackjack":
        if (room.game !== "blackjack") return "blackjack_action_unavailable";
        if (
          room.players.some(
            (player) => player.kind === "human" && !player.connected,
          )
        ) {
          return "blackjack_seats_not_ready";
        }
        startGame(room, this.fastMotion);
        break;
      case "update_air_hockey_room_settings":
      case "update_pool_room_settings":
        if (
          request.type === "update_pool_room_settings" &&
          room.game !== "pool"
        )
          return "pool_action_unavailable";
        if (
          request.type === "update_air_hockey_room_settings" &&
          room.game !== "air_hockey"
        )
          return "air_hockey_action_unavailable";
        room.name = request.name;
        room.visibility = request.visibility;
        if (request.type === "update_pool_room_settings") {
          if (room.game === "pool")
            room.aimGuide = request.aimGuide ?? room.aimGuide;
        } else if (room.game === "air_hockey") {
          room.difficulty = request.difficulty ?? room.difficulty;
        }
        break;
      case "update_room_settings":
        if (room.game !== "blackjack") return "blackjack_action_unavailable";
        room.name = request.name;
        room.visibility = request.visibility;
        room.hands = request.hands;
        room.autoStand = request.autoStand ?? room.autoStand;
        break;
      case "add_cpu": {
        if (room.players.length >= roomCapacity[room.game]) return "room_full";
        room.players.push(
          createCpu(
            room.players,
            room.game === "blackjack" ? undefined : "balanced",
          ),
        );
        break;
      }
      case "remove_cpu": {
        const index = room.players.findIndex(
          (player) => player.kind === "cpu" && player.id === request.playerId,
        );
        if (index === -1) return "cpu_not_found";
        room.players.splice(index, 1);
        break;
      }
    }

    this.store.save(room);
    this.publishRoom(room, { connection, requestId: request.requestId });
    if (wasPublic || room.visibility === "public") this.publishListings();
    this.scheduleBlackjackMove(room);
    this.schedulePoolCpu(room);
    return undefined;
  }

  /** Starts over with everyone still aboard, or waits for more company. */
  private playAgain(room: Room) {
    const seats =
      room.game === "pool"
        ? poolSeatCount.min
        : room.game === "air_hockey"
          ? airHockeySeatCount
          : 1;
    if (
      room.players.length >= seats &&
      room.players.every(
        (player) => player.kind === "cpu" || player.connected,
      )
    ) {
      startGame(room, this.fastMotion);
      if (room.game === "air_hockey") this.resumeAirHockey(room);
      return;
    }
    room.status = "waiting";
    if (room.game === "pool") delete room.pool;
    else if (room.game === "air_hockey") delete room.airHockey;
    else delete room.blackjack;
  }

  private resumeAirHockey(room: Extract<Room, { game: "air_hockey" }>) {
    const game = room.airHockey;
    const { code } = room;
    if (
      !game ||
      room.status !== "playing" ||
      room.players.some(
        (player) => player.kind === "human" && !player.connected,
      ) ||
      this.airHockeyTimers.has(code)
    )
      return;
    game.resume(performance.now());
    this.airHockeyTimers.set(
      code,
      setInterval(() => {
        const current = this.store.get(code);
        if (current?.game !== "air_hockey" || current.airHockey !== game) {
          this.stopAirHockey(code);
          return;
        }
        const update = game.advance(performance.now());
        if (update === "idle") return;
        const frame = game.frame;
        if (frame.winner !== null) {
          current.status = "finished";
          this.stopAirHockey(code);
        }
        this.store.save(current);
        if (update === "room") {
          this.publishRoom(current);
          if (frame.winner !== null && current.visibility === "public")
            this.publishListings();
        } else {
          for (const { id } of current.players) {
            this.seated.get(id)?.send({
              type: "air_hockey_frame",
              requestId: null,
              code,
              frame,
            });
          }
        }
      }, Math.floor(airHockeyStepMs)),
    );
  }

  private stopAirHockey(code: string) {
    clearInterval(this.airHockeyTimers.get(code));
    this.airHockeyTimers.delete(code);
  }

  private updatePoolAim(
    connection: RoomConnection,
    revision: number,
    shot: PoolShot | null,
  ) {
    const seat = connection.seat;
    const room = seat && this.store.get(seat.code);
    if (
      !seat ||
      room?.game !== "pool" ||
      room.status !== "playing" ||
      room.debugAutoplay ||
      room.pool?.revision !== revision ||
      room.pool.pending ||
      room.pool.state.turnId !== seat.playerId ||
      !room.pool.state.balls.some(({ number }) => number === 0) ||
      this.seated.get(seat.playerId) !== connection
    )
      return;
    const now = performance.now();
    const pool = room.pool;
    if (pool.queuedAim) {
      pool.queuedAim.connection = connection;
      pool.queuedAim.shot = shot;
      return;
    }
    const remaining = poolAimIntervalMs - (now - (pool.lastAimAt ?? -Infinity));
    if (remaining > 0) {
      // A delayed browser or transport can deliver the final edit in a burst.
      const queued = { connection, shot };
      pool.queuedAim = queued;
      setTimeout(() => {
        const current = this.store.get(room.code);
        if (
          current?.game !== "pool" ||
          current.pool !== pool ||
          pool.queuedAim !== queued
        )
          return;
        delete pool.queuedAim;
        this.updatePoolAim(queued.connection, revision, queued.shot);
      }, Math.ceil(remaining));
      return;
    }
    pool.lastAimAt = now;
    this.publishPoolAim(room, pool, shot, seat.playerId);
  }

  private publishPoolAim(
    room: PoolRoom,
    pool: NonNullable<PoolRoom["pool"]>,
    shot: PoolShot | null,
    excludeId?: string,
  ) {
    if (!shot && !pool.aim) return;
    pool.aim = shot ?? undefined;
    this.store.save(room);
    for (const { id } of room.players) {
      if (id === excludeId) continue;
      this.seated.get(id)?.send({
        type: "pool_aim_updated",
        requestId: null,
        code: room.code,
        revision: pool.revision,
        shot,
      });
    }
  }

  private playPool(
    connection: RoomConnection,
    request: PoolRequest,
  ): RoomError | undefined {
    const seat = connection.seat;
    const room = seat && this.store.get(seat.code);
    if (
      !seat ||
      room?.game !== "pool" ||
      room.status !== "playing" ||
      room.debugAutoplay ||
      room.pool?.revision !== request.revision ||
      room.pool.pending ||
      this.seated.get(seat.playerId) !== connection
    )
      return "pool_action_unavailable";

    const { state, revision, recentTurns } = room.pool;
    if (request.type === "pool_shoot") {
      if (!this.shootPool(room, seat.playerId, request.shot))
        return "pool_action_unavailable";
    } else {
      const placed = placePoolCueBall(state, seat.playerId, request.position);
      if (!placed) return "pool_action_unavailable";
      room.pool = { state: placed, revision: revision + 1, recentTurns };
    }

    this.store.save(room);
    this.publishRoom(room, { connection, requestId: request.requestId });
    return undefined;
  }

  private shootPool(room: PoolRoom, shooterId: string, shot: PoolShot) {
    const pool = room.pool;
    if (!pool || pool.pending) return false;
    const { state, revision, recentTurns } = pool;
    const fastMotion = this.poolFastMotion(room);
    const recorded = recordPoolShot(state, shooterId, shot, fastMotion);
    if (!recorded) return false;

    const summary = summarizePoolShot(
      state,
      recorded.state,
      room.players,
      revision + 1,
    );
    const cameraSettlesAt =
      Math.floor(performance.now()) +
      (fastMotion ? fastPoolCameraFlightMs : poolCameraFlightMs);
    const startsAt =
      cameraSettlesAt + (fastMotion ? fastPoolCameraHoldMs : poolCameraHoldMs);
    const pending: PendingPoolShot = {
      ...recorded,
      cameraSettlesAt,
      startsAt,
      summary,
      summaryMs: fastMotion ? fastPoolSummaryMs : poolSummaryMs,
    };
    room.pool = { state, revision: revision + 1, recentTurns, pending };
    this.poolTimers.set(
      room.code,
      setTimeout(
        () => this.showPoolSummary(room.code, pending),
        Math.ceil(startsAt + pending.durationMs - performance.now()),
      ),
    );
    return true;
  }

  private showPoolSummary(code: string, pending: PendingPoolShot) {
    this.poolTimers.delete(code);
    const room = this.store.get(code);
    if (room?.game !== "pool" || room.pool?.pending !== pending) return;
    pending.showingSummary = true;
    this.poolTimers.set(
      code,
      setTimeout(() => this.finishPoolShot(code, pending), pending.summaryMs),
    );
    this.store.save(room);
    this.publishRoom(room);
  }

  private finishPoolShot(code: string, pending: PendingPoolShot) {
    this.poolTimers.delete(code);
    const room = this.store.get(code);
    if (room?.game !== "pool" || room.pool?.pending !== pending) return;

    const { state, summary } = pending;
    const { revision, recentTurns } = room.pool;
    room.pool = {
      revision,
      state,
      recentTurns: [summary, ...recentTurns].slice(0, poolRecentTurnLimit),
    };
    if (state.winnerId !== null) room.status = "finished";
    this.store.save(room);
    this.publishRoom(room);
    if (room.status === "finished" && room.visibility === "public")
      this.publishListings();
    this.schedulePoolCpu(room);
  }

  private poolFastMotion(room: PoolRoom) {
    return (
      this.fastMotion ||
      room.fastMotion === true ||
      (room.debugAutoplay === true && room.debugAutoplaySpeed === "fast")
    );
  }

  private clearPoolTimer(code: string) {
    clearTimeout(this.poolTimers.get(code));
    this.poolTimers.delete(code);
  }

  private schedulePoolCpu(room: Room) {
    if (room.game !== "pool" || room.pool?.pending) return;
    const { code, pool } = room;
    this.clearPoolTimer(code);
    if (!pool || room.status !== "playing") return;
    const { state, revision, recentTurns } = pool;
    const shooter = state.turnId;
    const player = room.players.find(({ id }) => id === shooter);
    if (shooter === null || !player) return;
    if (!room.debugAutoplay && player.kind !== "cpu") {
      if (room.debugAutoplay === false && pool.lastAimAt === undefined)
        this.publishPoolAim(room, pool, null);
      return;
    }
    delete pool.queuedAim;
    const hasCue = state.balls.some(({ number }) => number === 0);
    const shot = hasCue ? choosePoolCpuShot(state) : undefined;
    if (hasCue && !shot) return;
    delete pool.lastAimAt;
    if (shot) this.publishPoolAim(room, pool, shot);

    this.poolTimers.set(
      code,
      setTimeout(
        () => {
          this.poolTimers.delete(code);
          const current = this.store.get(code);
          if (current?.game !== "pool" || current.pool !== pool) return;

          if (!shot) {
            const position = choosePoolCpuPlacement(state);
            const next = position && placePoolCueBall(state, shooter, position);
            if (!next) return;
            current.pool = { state: next, revision: revision + 1, recentTurns };
            this.store.save(current);
            this.publishRoom(current);
            this.schedulePoolCpu(current);
          } else {
            if (!this.shootPool(current, shooter, shot)) return;
            this.store.save(current);
            this.publishRoom(current);
          }
        },
        poolCpuThinkMs(this.poolFastMotion(room), state.ballInHand && hasCue),
      ),
    );
  }

  private playBlackjack(
    connection: RoomConnection,
    request: BlackjackRequest,
  ): RoomError | undefined {
    const seat = connection.seat;
    const room = seat && this.store.get(seat.code);
    if (
      !seat ||
      room?.game !== "blackjack" ||
      !room.blackjack ||
      room.debugAutoplay ||
      this.seated.get(seat.playerId) !== connection
    ) {
      return "blackjack_action_unavailable";
    }
    if (
      request.type === "blackjack_next_round" &&
      findHost(room)?.id !== seat.playerId
    ) {
      return "host_only";
    }
    if (
      (request.type === "blackjack_act" && !room.blackjack.canAct) ||
      !room.blackjack.apply(seat.playerId, request)
    ) {
      return "blackjack_action_unavailable";
    }
    this.publishBlackjack(room, { connection, requestId: request.requestId });
    return undefined;
  }

  private publishBlackjack(
    room: Extract<Room, { game: "blackjack" }>,
    reply?: RoomReply,
  ) {
    const finished = room.blackjack?.view.phase === "finished";
    if (finished) room.status = "finished";
    this.scheduleBlackjackMove(room);
    this.store.save(room);
    this.publishRoom(room, reply);
    if (finished && room.visibility === "public") this.publishListings();
  }

  private clearBlackjackMove(code: string) {
    clearTimeout(this.blackjackTimers.get(code));
    this.blackjackTimers.delete(code);
  }

  private scheduleBlackjackMove(room: Room) {
    if (room.game !== "blackjack") return;
    const { code, blackjack } = room;
    this.clearBlackjackMove(code);
    const move = blackjack?.nextTimedMove();
    if (!blackjack || !move) return;

    this.blackjackTimers.set(
      code,
      setTimeout(() => {
        this.blackjackTimers.delete(code);
        const current = this.store.get(code);
        if (current?.game !== "blackjack" || current.blackjack !== blackjack)
          return;
        if (move.run()) this.publishBlackjack(current);
        else this.scheduleBlackjackMove(current);
      }, move.delay),
    );
  }

  disconnect(connection: RoomConnection) {
    this.browsers.delete(connection);
    const seat = this.detach(connection);
    if (!seat) return;

    const { room, player } = seat;
    player.connected = false;
    if (room.game === "air_hockey") {
      this.stopAirHockey(room.code);
      room.airHockey?.stop();
    }
    if (
      room.game === "pool" &&
      room.pool?.state.turnId === player.id &&
      !room.debugAutoplay
    ) {
      delete room.pool.aim;
      delete room.pool.lastAimAt;
      delete room.pool.queuedAim;
    }
    this.store.save(room);
    this.publishRoom(room);
    this.seatTimers.set(
      player.id,
      setTimeout(() => {
        this.seatTimers.delete(player.id);
        const current = this.store.get(room.code);
        if (current) this.remove(current, player.id);
      }, this.graceMs),
    );
  }

  private join(
    connection: RoomConnection,
    room: Room,
    nickname: string,
    requestId: number,
    look?: Passenger,
  ) {
    clearTimeout(this.emptyTimers.get(room.code));
    this.emptyTimers.delete(room.code);
    const player = createHuman(nickname, chooseLook(room.players, look));
    if (room.debugAutoplay !== undefined && room.game !== "blackjack") {
      const index = room.players.findIndex(({ kind }) => kind === "cpu");
      const cpu = room.players[index];
      if (!cpu) throw new Error("A debug guest needs a CPU seat");
      // Keep the seat ID so a running shot or rally survives the handoff.
      player.id = cpu.id;
      room.players.splice(index, 1);
      if (room.game === "air_hockey")
        room.airHockey?.replacePlayer({ id: player.id, nickname }, false);
    }
    room.players.push(player);
    if (room.game === "blackjack") room.blackjack?.join(player);
    this.attach(connection, room, player, requestId);
    this.schedulePoolCpu(room);
    if (room.visibility === "public") this.publishListings();
  }

  private attach(
    connection: RoomConnection,
    room: Room,
    player: HumanSeat,
    requestId: number,
  ) {
    const host = findHost(room);
    if (!host) throw new Error("A player cannot join a room without a seat");

    connection.seat = { code: room.code, playerId: player.id };
    this.seated.set(player.id, connection);
    player.connected = true;
    this.store.save(room);
    connection.send({
      type: "room_entered",
      requestId,
      room: snapshot(room, host),
      playerId: player.id,
      token: player.token,
    });
    this.publishRoom(room, { connection });
    if (room.game === "air_hockey") this.resumeAirHockey(room);
  }

  private detach(connection: RoomConnection) {
    const seat = connection.seat;
    if (!seat) return;

    connection.seat = undefined;
    this.seated.delete(seat.playerId);
    const room = this.store.get(seat.code);
    const player = room?.players.find(({ id }) => id === seat.playerId);
    if (room && player?.kind === "human") return { room, player };
  }

  private leave(connection: RoomConnection) {
    const seat = this.detach(connection);
    if (!seat) return;

    this.remove(seat.room, seat.player.id, !seat.room.solo);
  }

  private remove(room: Room, playerId: string, keepEmpty = false) {
    this.emotedAt.delete(playerId);
    const index = room.players.findIndex(({ id }) => id === playerId);
    if (index === -1) return;
    room.players.splice(index, 1);
    if (findHost(room)) {
      if (room.debugAutoplay !== undefined && room.game !== "blackjack") {
        const cpu = createCpu(room.players, "balanced", playerId);
        room.players.push(cpu);
        if (room.game === "air_hockey") {
          room.airHockey?.replacePlayer(
            { id: cpu.id, nickname: cpu.nickname },
            true,
          );
          this.resumeAirHockey(room);
        }
      } else if (room.game === "blackjack") {
        room.blackjack?.withdraw(playerId);
        if (room.blackjack?.view.phase === "finished") room.status = "finished";
        this.scheduleBlackjackMove(room);
      } else if (room.game === "air_hockey") {
        this.stopAirHockey(room.code);
        if (room.status === "playing" && room.airHockey) {
          room.airHockey.forfeit(playerId);
          room.status = "finished";
        }
      } else if (room.status === "playing" && room.pool) {
        const { state, revision, recentTurns, pending } = room.pool;
        if (pending) {
          const next = withdrawPoolPlayer(pending.state, playerId);
          if (
            next.turnId !== pending.state.turnId ||
            next.winnerId !== pending.state.winnerId
          ) {
            pending.summary = {
              ...pending.summary,
              next: poolNextTurnText(next, room.players),
            };
          }
          pending.state = next;
        } else {
          const next = withdrawPoolPlayer(state, playerId);
          room.pool = { revision: revision + 1, state: next, recentTurns };
          if (next.winnerId !== null) room.status = "finished";
        }
      }
      this.store.save(room);
      this.publishRoom(room);
      this.schedulePoolCpu(room);
    } else {
      this.clearBlackjackMove(room.code);
      this.stopAirHockey(room.code);
      this.clearPoolTimer(room.code);
      if (room.game === "pool") delete room.pool?.pending;
      if (keepEmpty) {
        room.players = [];
        this.store.save(room);
        this.emptyTimers.set(
          room.code,
          setTimeout(() => {
            this.emptyTimers.delete(room.code);
            this.store.delete(room.code);
            if (room.visibility === "public") this.publishListings();
          }, this.graceMs),
        );
      } else {
        this.store.delete(room.code);
      }
    }
    if (room.visibility === "public") this.publishListings();
  }

  private list(): RoomListing[] {
    const rooms: RoomListing[] = [];
    for (const {
      visibility,
      code,
      name,
      game,
      status,
      players,
    } of this.store.list()) {
      if (
        visibility === "public" &&
        (status === "waiting" || players.length > 0)
      ) {
        const common = { code, name, status, seatsTaken: players.length };
        rooms.push(
          game === "pool"
            ? { ...common, game, seatCount: poolSeatCount.max }
            : game === "air_hockey"
              ? { ...common, game, seatCount: airHockeySeatCount }
              : { ...common, game, seatCount: blackjackSeatCount },
        );
      }
    }
    return rooms;
  }

  private publishListings() {
    const rooms = this.list();
    for (const browser of this.browsers) {
      browser.send({ type: "rooms_listed", requestId: null, rooms });
    }
  }

  private publishRoom(room: Room, reply?: RoomReply) {
    const host = findHost(room);
    if (!host) return;

    const update = snapshot(room, host);
    for (const { id } of room.players) {
      const connection = this.seated.get(id);
      if (!connection) continue;
      const requestId =
        connection === reply?.connection ? reply.requestId : null;
      if (requestId === undefined) continue;
      connection.send({ type: "room_updated", requestId, room: update });
    }
  }
}
