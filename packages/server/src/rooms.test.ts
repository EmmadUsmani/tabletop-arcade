import {
  type BlackjackCard,
  BlackjackShoe,
  blackjackMaxBet,
  blackjackMinBet,
  blackjackTurnMs,
  chipStaggerMs,
  passengerNames,
  poolShotTargets,
  recordPoolShot,
  type ServerMessage,
  serverMessageSchema,
} from "@tabletop-arcade/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoomDirectory } from "./rooms";
import { createArcadeTransport } from "./transport";

const grace = 60_000;
const drawFromShoe = BlackjackShoe.prototype.draw;
const createBlackjack = {
  type: "create_room",
  nickname: "Rae",
  game: "blackjack",
  name: "Evening Blackjack",
  visibility: "public",
  hands: 15,
};

function player(connect: ReturnType<typeof createArcadeTransport>) {
  const inbox: ServerMessage[] = [];
  const socket = connect((message) =>
    inbox.push(serverMessageSchema.parse(message)),
  );
  let nextId = 0;
  return {
    inbox,
    close: socket.close,
    request(request: { type: string } & Record<string, unknown>) {
      const requestId = ++nextId;
      socket.receive(JSON.stringify({ ...request, requestId }));
      return inbox.find((message) => message.requestId === requestId);
    },
  };
}

function enteredRoom(reply: ServerMessage | undefined) {
  if (reply?.type !== "room_entered" || reply.room.game !== "blackjack")
    throw new Error("Expected to enter a Blackjack room");
  return { ...reply, room: reply.room };
}

function updatedRoom(inbox: ServerMessage[]) {
  const lastUpdate = inbox
    .filter((message) => message.type === "room_updated")
    .at(-1);
  return lastUpdate?.room.game === "blackjack" ? lastUpdate.room : undefined;
}

function blackjack(reply: ServerMessage | undefined) {
  if (
    reply?.type !== "room_updated" ||
    reply.room.game !== "blackjack" ||
    !reply.room.blackjack
  )
    throw new Error("Expected a blackjack update");
  return reply.room.blackjack;
}

function listedRooms(inbox: ServerMessage[]) {
  const lastListing = inbox
    .filter((message) => message.type === "rooms_listed")
    .at(-1);
  return lastListing?.rooms;
}

describe("single player rooms", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts privately, restores only the owner and closes on exit", () => {
    const connect = createArcadeTransport();
    const host = player(connect);
    const visitor = player(connect);
    const settings = {
      game: "blackjack",
      cpuCount: 6,
      hands: 20,
      autoStand: true,
    };
    const request = { type: "create_solo_room", nickname: "Rae", settings };
    const { room, playerId, token } = enteredRoom(host.request(request));
    expect(room).toMatchObject({
      solo: true,
      status: "playing",
      visibility: "private",
      hostId: playerId,
      hands: 20,
      autoStand: true,
      blackjack: { phase: "betting", round: 1 },
    });
    expect(room.players.filter(({ kind }) => kind === "cpu")).toHaveLength(6);
    expect(room).not.toHaveProperty("debugAutoplay");
    expect(host.request(request)).toMatchObject({ code: "already_seated" });
    expect(visitor.request({ type: "list_rooms" })).toMatchObject({
      rooms: [],
    });
    expect(
      visitor.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    ).toMatchObject({ code: "room_not_found" });
    expect(
      host.request({ type: "set_debug_autoplay", enabled: true }),
    ).toMatchObject({ code: "invalid_message" });
    const debug = player(createArcadeTransport(new RoomDirectory("debug")));
    expect(debug.request(request)).toMatchObject({ code: "invalid_message" });

    host.close();
    vi.advanceTimersByTime(1_000);
    const rejoin = { type: "rejoin_room", code: room.code, token };
    expect(enteredRoom(visitor.request(rejoin))).toMatchObject({
      playerId,
      room: { solo: true },
    });
    expect(visitor.request({ type: "leave_room" })).toMatchObject({
      type: "room_left",
    });
    expect(visitor.request(rejoin)).toMatchObject({ code: "seat_unavailable" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["pool", 1, { pool: { state: { mode: "8-ball", isBreak: true } } }],
    ["pool", 5, { pool: { state: { mode: "9-ball", isBreak: true } } }],
    ["air_hockey", 1, { airHockey: { frame: { score: [0, 0] } } }],
  ])("starts %s with %i CPUs on entry", (game, cpuCount, state) => {
    const host = player(createArcadeTransport());
    const reply = host.request({
      type: "create_solo_room",
      nickname: "Rae",
      settings: { game, cpuCount },
    });
    expect(reply).toMatchObject({
      type: "room_entered",
      room: { game, solo: true, status: "playing", ...state },
    });
    if (reply?.type !== "room_entered") throw new Error("Expected a solo room");
    expect(reply.room.players).toHaveLength(cpuCount + 1);
    host.request({ type: "leave_room" });
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    { game: "blackjack", cpuCount: 7, hands: 5 },
    { game: "blackjack", cpuCount: 0, hands: 6 },
    { game: "pool", cpuCount: 0 },
    { game: "pool", cpuCount: 6 },
    { game: "air_hockey", cpuCount: 2 },
    { game: "air_hockey", cpuCount: 1, visibility: "public" },
  ])("rejects invalid solo settings %j", (settings) => {
    const host = player(createArcadeTransport());
    expect(
      host.request({ type: "create_solo_room", nickname: "Rae", settings }),
    ).toMatchObject({ type: "error", code: "invalid_message" });
  });
});

describe("debug rooms", () => {
  let connect: ReturnType<typeof createArcadeTransport>;

  beforeEach(() => {
    vi.useFakeTimers();
    connect = createArcadeTransport(new RoomDirectory("debug"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("creates a private room already taking bets with three CPUs", () => {
    const host = player(connect);
    const { room, playerId, token } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    expect(room).toMatchObject({
      game: "blackjack",
      hostId: playerId,
      visibility: "private",
      status: "playing",
      hands: 5,
      autoStand: false,
      players: [
        { id: playerId, kind: "human", connected: true },
        { kind: "cpu", personality: "cautious" },
        { kind: "cpu", personality: "balanced" },
        { kind: "cpu", personality: "bold" },
      ],
      blackjack: { phase: "betting", round: 1 },
    });
    host.close();
    vi.advanceTimersByTime(5_000);

    const returning = player(connect);
    const rejoined = enteredRoom(
      returning.request({ type: "rejoin_room", code: room.code, token }),
    );
    expect(rejoined.playerId).toBe(playerId);
    expect(
      rejoined.room.blackjack?.players.map(({ hands }) => hands.length),
    ).toEqual([0, 1, 1, 1]);
    expect(
      blackjack(returning.request({ type: "blackjack_bet", round: 1, bet: 10 }))
        .players[0]?.hands[0]?.bet,
    ).toBe(10);
  });

  it("isolates room codes, rejoin tokens and public listings across endpoints", () => {
    const regular = createArcadeTransport();
    const normalHost = player(regular);
    const browser = player(regular);
    const debugHost = player(connect);
    const debugGuest = player(connect);
    const normal = enteredRoom(normalHost.request(createBlackjack));
    browser.request({ type: "list_rooms" });
    const debugRequest = { type: "create_debug_room", game: "blackjack" };
    const debug = enteredRoom(debugHost.request(debugRequest));

    expect(browser.request(debugRequest)).toMatchObject({
      code: "invalid_message",
    });
    expect(debugGuest.request(createBlackjack)).toMatchObject({
      code: "invalid_message",
    });
    expect(debugGuest.request({ type: "list_rooms" })).toMatchObject({
      code: "invalid_message",
    });
    expect(listedRooms(browser.inbox)).toMatchObject([
      { code: normal.room.code },
    ]);
    expect(
      browser.inbox.filter(({ type }) => type === "rooms_listed"),
    ).toHaveLength(1);

    for (const [guest, other] of [
      [browser, debug],
      [debugGuest, normal],
    ] as const) {
      const code = other.room.code;
      expect(
        guest.request({ type: "join_room", code, nickname: "Guest" }),
      ).toMatchObject({
        code: "room_not_found",
      });
      expect(
        guest.request({ type: "rejoin_room", code, token: other.token }),
      ).toMatchObject({
        code: "seat_unavailable",
      });
    }
    expect(normalHost.inbox).toEqual([normal]);
    expect(debugHost.inbox).toEqual([debug]);
  });

  it("lets a debug guest bet in the current hand while bets are open", () => {
    const host = player(connect);
    const guest = player(connect);
    const { room, playerId } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    const bet = { type: "blackjack_bet", round: 1, bet: 10 };
    host.request(bet);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    expect(joined.room).toMatchObject({
      code: room.code,
      hostId: playerId,
      status: "playing",
      blackjack: {
        phase: "betting",
        round: 1,
        players: [
          { id: playerId, chips: 90, hands: [{ bet: 10 }] },
          {},
          {},
          {},
          { id: joined.playerId, nickname: "Lee", chips: 100, hands: [] },
        ],
      },
    });
    expect(updatedRoom(host.inbox)).toEqual(joined.room);
    vi.runAllTimers();
    expect(updatedRoom(host.inbox)?.blackjack?.phase).toBe("betting");
    const dealt = blackjack(guest.request(bet));
    expect(dealt.players.at(-1)?.hands[0]?.cards).toHaveLength(2);
    expect(updatedRoom(host.inbox)?.blackjack).toEqual(dealt);
  });

  it("queues debug guests after the deal and seats those still in the room on the next hand", () => {
    const host = player(connect);
    const { room } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    const load = {
      type: "load_debug_blackjack_scenario",
      scenario: "split_hand",
    };
    const game = blackjack(host.request(load));
    const join = { type: "join_room", code: room.code };
    const guest = player(connect);
    const joined = enteredRoom(guest.request({ ...join, nickname: "Lee" }));
    expect(joined.room.blackjack).toEqual(game);
    expect(updatedRoom(host.inbox)).toEqual(joined.room);
    expect(guest.request(load)).toMatchObject({ code: "host_only" });
    const autoplay = { type: "set_debug_autoplay", enabled: true };
    expect(guest.request(autoplay)).toMatchObject({ code: "host_only" });

    const leaving = player(connect);
    enteredRoom(leaving.request({ ...join, nickname: "Iris" }));
    const finalSeat = player(connect);
    enteredRoom(finalSeat.request({ ...join, nickname: "Sam" }));
    expect(player(connect).request({ ...join, nickname: "Jo" })).toMatchObject({
      code: "room_full",
    });
    leaving.request({ type: "leave_room" });
    guest.close();
    const returning = player(connect);
    expect(
      enteredRoom(
        returning.request({
          type: "rejoin_room",
          code: room.code,
          token: joined.token,
        }),
      ).playerId,
    ).toBe(joined.playerId);

    vi.advanceTimersToNextTimer();
    host.request({
      type: "blackjack_act",
      turnId: game.turn?.id,
      action: "stand",
    });
    vi.runAllTimers();
    expect(updatedRoom(host.inbox)?.blackjack?.phase).toBe("round_over");
    const next = blackjack(
      host.request({ type: "blackjack_next_round", round: 1 }),
    );
    expect(next).toMatchObject({ phase: "betting", round: 2 });
    expect(next.players.map(({ nickname }) => nickname)).toEqual([
      ...room.players.map(({ nickname }) => nickname),
      "Lee",
      "Sam",
    ]);
    expect(next.players[4]).toMatchObject({ chips: 100, hands: [] });
    expect(updatedRoom(returning.inbox)?.blackjack).toEqual(next);
  });

  it("seats guests from a finished debug game when a scenario loads", () => {
    const host = player(connect);
    const { room } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    const load = {
      type: "load_debug_blackjack_scenario",
      scenario: "final_hand",
    };
    host.request(load);
    host.request({ type: "set_debug_autoplay", enabled: true });
    vi.runAllTimers();
    const finished = updatedRoom(host.inbox)?.blackjack;
    expect(finished?.phase).toBe("finished");
    const guest = player(connect);
    const join = { type: "join_room", code: room.code, nickname: "Lee" };
    const joined = enteredRoom(guest.request(join));
    expect(joined.room.blackjack).toEqual(finished);
    const restarted = blackjack(host.request(load));
    expect(restarted).toMatchObject({ phase: "betting", round: 5 });
    expect(restarted.players.at(-1)).toMatchObject({
      id: joined.playerId,
      nickname: "Lee",
      hands: [],
    });
    guest.request({ type: "leave_room" });
    host.request({ type: "leave_room" });
    expect(player(connect).request(join)).toMatchObject({
      code: "room_not_found",
    });
  });

  it("lets only the debug host start and pause all-CPU auto-play", () => {
    const host = player(connect);
    const guest = player(connect);
    const regular = player(createArcadeTransport());
    const { playerId, room } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    const enable = { type: "set_debug_autoplay", enabled: true };
    expect(room.debugAutoplay).toBe(false);
    expect(guest.request(enable)).toMatchObject({ code: "host_only" });
    const normal = enteredRoom(regular.request(createBlackjack));
    expect(normal.room.debugAutoplay).toBeUndefined();
    const rejected = regular.request(enable);
    expect(rejected).toMatchObject({ code: "invalid_message" });

    expect(host.request(enable)).toMatchObject({
      room: { debugAutoplay: true },
    });
    expect(
      host.request({ type: "blackjack_bet", round: 1, bet: 10 }),
    ).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(host.request({ ...enable, enabled: false })).toMatchObject({
      room: { debugAutoplay: false },
    });
    vi.runAllTimers();
    expect(updatedRoom(host.inbox)?.blackjack).toMatchObject({
      phase: "betting",
      round: 1,
      players: [{ id: playerId, hands: [] }, {}, {}, {}],
    });

    host.request(enable);
    vi.runAllTimers();
    expect(updatedRoom(host.inbox)).toMatchObject({
      status: "finished",
      blackjack: { phase: "finished", round: 5 },
    });
    const standings = updatedRoom(host.inbox)?.blackjack?.standings;
    expect(standings).toHaveLength(4);
    expect(standings).toContainEqual(expect.objectContaining({ playerId }));
    expect(regular.inbox).toEqual([normal, rejected]);
  });

  it("paces the reveal, payout, results hold and discard across both seats", () => {
    const host = player(connect);
    const guest = player(connect);
    const { room } = enteredRoom(
      host.request({ type: "create_debug_room", game: "blackjack" }),
    );
    const opening = blackjack(
      host.request({
        type: "load_debug_blackjack_scenario",
        scenario: "dealer_blackjack",
      }),
    );
    const entrant = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    const checkBoth = (expected: object) => {
      const game = updatedRoom(host.inbox)?.blackjack;
      expect(game).toMatchObject(expected);
      expect(updatedRoom(guest.inbox)?.blackjack).toEqual(game);
    };

    expect(entrant.room.blackjack).toEqual(opening);
    expect(opening).toMatchObject({
      phase: "dealer",
      shoeCards: 302,
      discardedCards: 0,
      dealer: [{ rank: "A" }, null],
      players: Array.from({ length: 4 }, () => ({
        chips: 90,
        hands: [{ outcome: null }],
      })),
    });
    // Four wagers, shuffle, opening deal and beats after the deal and before reveal.
    const twoChipWagerMs = 380 + chipStaggerMs;
    vi.advanceTimersByTime(4 * twoChipWagerMs + 900 + 1_590 + 270 + 449);
    expect(updatedRoom(host.inbox)?.blackjack).toEqual(opening);
    vi.advanceTimersByTime(1);
    checkBoth({ phase: "dealer", dealer: [{ rank: "A" }, { rank: "K" }] });
    expect(
      updatedRoom(host.inbox)?.blackjack?.players[0]?.hands[0]?.outcome,
    ).toBeNull();

    // Flip, blackjack cue and beats before revealing the payouts.
    vi.advanceTimersByTime(620 + 620 + 300 + 399);
    checkBoth({ phase: "dealer" });
    vi.advanceTimersByTime(1);
    checkBoth({
      phase: "results",
      players: [{ hands: [{ outcome: "loss" }] }, {}, {}, {}],
    });
    const next = { type: "blackjack_next_round", round: 1 };
    vi.advanceTimersByTime(4 * (420 + chipStaggerMs) + 1_999);
    checkBoth({ phase: "results" });
    expect(host.request(next)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.advanceTimersByTime(1);
    checkBoth({ phase: "clearing", discardedCards: 10, shoeCards: 302 });
    vi.advanceTimersByTime(759);
    expect(host.request(next)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.advanceTimersByTime(1);
    checkBoth({ phase: "round_over", discardedCards: 10, shoeCards: 302 });
    expect(blackjack(host.request(next))).toMatchObject({
      round: 2,
      discardedCards: 10,
      shoeCards: 302,
    });
  });

  it("shows the CPU bettor while thinking and shortens auto-play only at fast speed", () => {
    const random = vi.spyOn(Math, "random").mockReturnValue(0);
    for (const speed of ["normal", "fast"]) {
      const host = player(connect);
      const { playerId, room } = enteredRoom(
        host.request({ type: "create_debug_room", game: "blackjack" }),
      );
      expect(room.blackjack?.bettingPlayerId).toBe(room.players[1]?.id);
      const starting = blackjack(
        host.request({ type: "set_debug_autoplay", enabled: true, speed }),
      );
      expect(starting).toMatchObject({
        fastMotion: speed === "fast",
        bettingPlayerId: playerId,
      });
      const firstWagerMs = speed === "fast" ? 70 : 350;
      vi.advanceTimersByTime(firstWagerMs - 1);
      expect(updatedRoom(host.inbox)?.blackjack).toEqual(starting);
      random.mockReturnValueOnce(0.12);
      vi.advanceTimersByTime(1);
      expect(updatedRoom(host.inbox)?.blackjack).toMatchObject({
        bettingPlayerId: room.players[1]?.id,
        players: [{ hands: [{ bet: 7 }] }, {}, {}, {}],
      });
      const secondWagerMs = Math.ceil(
        (380 + 385 + 2 * chipStaggerMs) / (speed === "fast" ? 5 : 1),
      );
      vi.advanceTimersByTime(secondWagerMs - 1);
      expect(updatedRoom(host.inbox)?.blackjack?.players[1]?.hands).toEqual([]);
      vi.advanceTimersByTime(1);
      expect(updatedRoom(host.inbox)?.blackjack).toMatchObject({
        bettingPlayerId: room.players[2]?.id,
        players: [{}, { hands: [{ bet: 4 }] }, {}, {}],
      });
      host.request({ type: "leave_room" });
    }
  });

  it("uses fast room motion for a paced CPU split in the debug preset", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const host = player(connect);
    const { playerId } = enteredRoom(
      host.request({
        type: "create_debug_room",
        game: "blackjack",
        fastMotion: true,
      }),
    );
    expect(
      blackjack(
        host.request({
          type: "load_debug_blackjack_scenario",
          scenario: "split_hand",
        }),
      ),
    ).toMatchObject({ fastMotion: true, turn: { playerId } });
    host.request({
      type: "set_debug_autoplay",
      enabled: true,
      speed: "normal",
    });
    const openingAndDecisionMs = Math.ceil(
      (4 * (380 + chipStaggerMs) + 900 + 1_590 + 270 + 700) / 5,
    );
    vi.advanceTimersByTime(openingAndDecisionMs - 1);
    expect(updatedRoom(host.inbox)?.blackjack?.players[0]?.hands).toHaveLength(
      1,
    );
    vi.advanceTimersByTime(1);
    const split = updatedRoom(host.inbox)?.blackjack;
    expect(split?.change).toMatchObject({
      type: "action",
      action: "split",
      playerId,
    });
    expect(split?.players[0]?.hands).toHaveLength(2);
  });

  it("loads each preset in the host's debug room and invalidates the old turn", () => {
    const host = player(connect);
    const visitor = player(connect);
    const regular = player(createArcadeTransport());
    const create = { type: "create_debug_room", game: "blackjack" };
    const { playerId, room } = enteredRoom(host.request(create));
    const regularRoom = enteredRoom(regular.request(createBlackjack));
    const load = { type: "load_debug_blackjack_scenario" };
    const split = { ...load, scenario: "split_hand" };
    expect(visitor.request(split)).toMatchObject({ code: "host_only" });
    const otherRoom = enteredRoom(visitor.request(create));
    const rejected = regular.request(split);
    expect(rejected).toMatchObject({ code: "invalid_message" });

    host.request({ type: "set_debug_autoplay", enabled: true });
    const loaded = host.request(split);
    expect(loaded).toMatchObject({
      room: { code: room.code, players: room.players, debugAutoplay: false },
    });
    const splitGame = blackjack(loaded);
    expect(splitGame).toMatchObject({
      revision: expect.any(Number),
      change: { type: "reset" },
      phase: "playing",
      round: 1,
      dealer: [{ rank: "6" }, null],
      turn: { playerId, actions: [], remainingMs: null },
    });
    expect(
      splitGame.players[0]?.hands[0]?.cards.map(({ rank }) => rank),
    ).toEqual(["8", "8"]);
    vi.advanceTimersByTime(500);
    expect(updatedRoom(host.inbox)?.blackjack).toEqual(splitGame);
    const oldTurn = splitGame.turn?.id;
    const action = { type: "blackjack_act", action: "split" };
    expect(host.request({ ...action, turnId: oldTurn })).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.advanceTimersByTime(4_100);
    expect(updatedRoom(host.inbox)?.blackjack?.turn?.actions).toContain(
      "split",
    );
    const splitResult = blackjack(host.request({ ...action, turnId: oldTurn }));
    expect(splitResult.players[0]?.hands).toHaveLength(2);
    expect(splitResult).toMatchObject({
      revision: splitGame.revision + 2,
      change: { type: "action", playerId, handIndex: 0, action: "split" },
      dealer: [{ rank: "6" }, null],
    });

    host.request({ ...load, scenario: "dealer_blackjack" });
    vi.runAllTimers();
    const dealer = updatedRoom(host.inbox)?.blackjack;
    expect(dealer).toMatchObject({
      phase: "round_over",
      dealer: [{ rank: "A" }, { rank: "K" }],
      turn: null,
    });
    for (const seat of dealer?.players ?? []) {
      expect(seat).toMatchObject({ chips: 90, hands: [{ outcome: "loss" }] });
    }

    const final = blackjack(host.request({ ...load, scenario: "final_hand" }));
    expect(final).toMatchObject({ phase: "betting", round: 5 });
    for (const seat of final.players) {
      expect(seat).toMatchObject({ chips: 100, hands: [] });
    }
    host.request({ type: "set_debug_autoplay", enabled: true });
    vi.runAllTimers();
    expect(updatedRoom(host.inbox)).toMatchObject({
      status: "finished",
      blackjack: { phase: "finished", round: 5 },
    });
    const restarted = host.request(split);
    expect(restarted).toMatchObject({
      room: { status: "playing", debugAutoplay: false },
    });
    expect(host.request({ ...action, turnId: oldTurn })).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(updatedRoom(visitor.inbox)).toMatchObject({
      code: otherRoom.room.code,
      blackjack: { phase: "betting", round: 1 },
    });
    expect(regular.inbox).toEqual([regularRoom, rejected]);
  });
});

describe("pool and air hockey debug rooms", () => {
  let connect: ReturnType<typeof createArcadeTransport>;

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "performance",
      ],
    });
    connect = createArcadeTransport(new RoomDirectory("debug"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const loadPool = (scenario: string) => ({
    type: "load_debug_pool_scenario",
    scenario,
  });
  const loadHockey = (scenario: string) => ({
    type: "load_debug_air_hockey_scenario",
    scenario,
  });
  const autoplay = { type: "set_debug_autoplay", enabled: true, speed: "fast" };

  function lastUpdate(client: ReturnType<typeof player>) {
    return client.inbox
      .filter((message) => message.type === "room_updated")
      .at(-1)?.room;
  }

  it.each(["8-ball", "9-ball"] as const)(
    "loads the %s presets and completes a full CPU rack",
    (mode) => {
      let seed = 42;
      vi.spyOn(Math, "random").mockImplementation(() => {
        seed = (Math.imul(seed, 1_664_525) + 1_013_904_223) >>> 0;
        return seed / 2 ** 32;
      });
      const host = player(connect);
      const created = host.request({
        type: "create_debug_room",
        game: "pool",
        mode,
      });
      if (created?.type !== "room_entered" || created.room.game !== "pool")
        throw new Error("Expected a started Pool room");
      const { room, playerId } = created;
      expect(room).toMatchObject({
        visibility: "private",
        status: "playing",
        debugAutoplay: false,
        pool: { state: { mode, turnId: playerId, isBreak: true } },
      });
      expect(room.players.filter(({ kind }) => kind === "cpu")).toHaveLength(
        mode === "8-ball" ? 1 : 2,
      );
      expect(host.request(loadHockey("face_off"))).toMatchObject({
        code: "air_hockey_action_unavailable",
      });
      expect(host.request(loadPool("ball_in_hand"))).toMatchObject({
        room: { pool: { state: { isBreak: false, ballInHand: true } } },
      });
      const nearEnd = host.request(loadPool("one_ball_left"));
      const state =
        nearEnd?.type === "room_updated" &&
        nearEnd.room.game === "pool" &&
        nearEnd.room.pool?.state;
      if (!state) throw new Error("Expected the one ball left layout");
      expect(poolShotTargets(state)).toEqual(mode === "8-ball" ? [3] : [8]);
      expect(state.balls.map(({ number }) => number)).toEqual(
        mode === "8-ball" ? [0, 3, 8, 11] : [0, 8, 9],
      );
      expect(host.request(loadPool("shot_on_8"))).toMatchObject(
        mode === "8-ball"
          ? {
              room: {
                pool: { state: { solidsPlayerId: playerId, isBreak: false } },
              },
            }
          : { code: "pool_action_unavailable" },
      );
      const reset = host.request(loadPool("break"));
      expect(reset).toMatchObject({
        room: { pool: { state: { isBreak: true } } },
      });
      host.request(autoplay);
      vi.advanceTimersByTime(100);
      expect(lastUpdate(host)).toMatchObject({
        pool: { playback: { startsAt: expect.any(Number) } },
      });
      vi.advanceTimersByTime(180_000);
      const finished = lastUpdate(host);
      if (finished?.game !== "pool") throw new Error("Expected a Pool result");
      expect(finished.status).toBe("finished");
      expect(room.players.map(({ id }) => id)).toContain(
        finished.pool?.state.winnerId,
      );
    },
  );

  it("cancels pool playback on reset and cancels a CPU's pending turn on take-back", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const host = player(connect);
    const created = host.request({ type: "create_debug_room", game: "pool" });
    expect(created).toMatchObject({ type: "room_entered" });
    const shot = {
      type: "pool_shoot",
      revision: 0,
      shot: {
        direction: { x: -1, y: 0 },
        power: 0.05,
        tipOffset: { x: 0, y: 0 },
      },
    };
    host.request({ ...autoplay, speed: "normal" });
    expect(host.request(shot)).toMatchObject({
      code: "pool_action_unavailable",
    });
    vi.advanceTimersByTime(1_099);
    expect(lastUpdate(host)).toMatchObject({ pool: { revision: 0 } });
    host.request({ type: "set_debug_autoplay", enabled: false });
    vi.advanceTimersByTime(1);
    expect(lastUpdate(host)).toMatchObject({
      debugAutoplay: false,
      pool: { revision: 0 },
    });
    expect(host.request(shot)).toMatchObject({
      room: { pool: { playback: { startsAt: expect.any(Number) } } },
    });
    expect(host.request(loadPool("ball_in_hand"))).toMatchObject({
      room: { pool: { revision: 2 } },
    });
    expect(host.request(shot)).toMatchObject({
      code: "pool_action_unavailable",
    });
    vi.advanceTimersByTime(60_000);
    expect(lastUpdate(host)).toMatchObject({
      pool: { revision: 2, state: { ballInHand: true } },
    });
  });

  it("keeps air hockey presets and controls synchronized across a CPU seat handoff", () => {
    const host = player(connect);
    const guest = player(connect);
    const outsider = player(connect);
    const created = host.request({
      type: "create_debug_room",
      game: "air_hockey",
    });
    if (created?.type !== "room_entered" || created.room.game !== "air_hockey")
      throw new Error("Expected to enter an Air hockey room");
    const { code, players } = created.room;
    expect(created.room).toMatchObject({
      status: "playing",
      visibility: "private",
      debugAutoplay: false,
      players: [{ kind: "human" }, { kind: "cpu" }],
    });
    expect(host.request(loadHockey("six_six"))).toMatchObject({
      room: { airHockey: { frame: { score: [6, 6], rally: 1 } } },
    });
    expect(host.request(loadHockey("face_off"))).toMatchObject({
      room: {
        airHockey: {
          frame: {
            score: [0, 0],
            serveTicks: 60,
            puck: { x: 0, y: 0 },
            rally: 2,
          },
        },
      },
    });
    const join = { type: "join_room", code, nickname: "Lee" };
    expect(guest.request(join)).toMatchObject({
      type: "room_entered",
      playerId: players[1]?.id,
      room: {
        airHockey: { seats: [{ nickname: "Player" }, { nickname: "Lee" }] },
      },
    });
    expect(outsider.request(join)).toMatchObject({ code: "room_full" });
    expect(guest.request(loadHockey("six_six"))).toMatchObject({
      code: "host_only",
    });
    expect(guest.request(autoplay)).toMatchObject({ code: "host_only" });
    host.request({ type: "leave_room" });
    expect(lastUpdate(guest)).toMatchObject({
      hostId: players[1]?.id,
      status: "playing",
      players: [{ nickname: "Lee" }, { kind: "cpu" }],
    });
    const loaded = guest.request(loadHockey("puck_in_your_half"));
    expect(loaded).toMatchObject({
      room: {
        airHockey: {
          frame: { puck: { x: 0, y: expect.closeTo(-0.41) }, rally: 3 },
        },
      },
    });
    const move = { type: "air_hockey_move", target: { x: 0.1, y: -0.5 } };
    expect(guest.request({ ...move, rally: 2 })).toMatchObject({
      code: "air_hockey_action_unavailable",
    });
    expect(guest.request({ ...move, rally: 3 })).toMatchObject({
      type: "air_hockey_move_ack",
    });
    guest.request(loadHockey("six_six"));
    guest.request(autoplay);
    expect(guest.request({ ...move, rally: 4 })).toMatchObject({
      code: "air_hockey_action_unavailable",
    });
    vi.advanceTimersByTime(2_500);
    expect(lastUpdate(guest)).toMatchObject({
      status: "finished",
      airHockey: { frame: { score: [6, 7], winner: 1 } },
    });
  });

  it.each(["pool", "air_hockey"] as const)(
    "keeps %s debug commands and invites isolated from regular rooms",
    (game) => {
      const regular = createArcadeTransport();
      const normalHost = player(regular);
      const normal = normalHost.request({
        type: "create_room",
        game,
        nickname: "Rae",
        name: "Public room",
        visibility: "public",
      });
      const debugHost = player(connect);
      const create = { type: "create_debug_room", game };
      const debug = debugHost.request(create);
      if (normal?.type !== "room_entered" || debug?.type !== "room_entered")
        throw new Error("Expected both rooms to start");
      const scenario =
        game === "pool" ? loadPool("break") : loadHockey("face_off");
      expect(normalHost.request(scenario)).toMatchObject({
        code: "invalid_message",
      });
      expect(normalHost.request(autoplay)).toMatchObject({
        code: "invalid_message",
      });
      const browser = player(regular);
      expect(browser.request(create)).toMatchObject({
        code: "invalid_message",
      });
      expect(browser.request({ type: "list_rooms" })).toMatchObject({
        rooms: [{ name: "Public room" }],
      });
      expect(listedRooms(browser.inbox)).toHaveLength(1);
      const join = { type: "join_room", nickname: "Guest" };
      expect(browser.request({ ...join, code: debug.room.code })).toMatchObject(
        { code: "room_not_found" },
      );
      expect(
        player(connect).request({ ...join, code: normal.room.code }),
      ).toMatchObject({ code: "room_not_found" });
    },
  );
});

describe("blackjack rooms", () => {
  let connect: ReturnType<typeof createArcadeTransport>;

  beforeEach(() => {
    vi.useFakeTimers();
    connect = createArcadeTransport(
      new RoomDirectory("regular", undefined, grace),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("lets a regular-room CPU split a pair on its turn", () => {
    const ranks: BlackjackCard["rank"][] = [
      "K",
      "8",
      "10",
      "9",
      "8",
      "7",
      "3",
      "2",
    ];
    vi.spyOn(BlackjackShoe.prototype, "draw").mockImplementation(function (
      this: BlackjackShoe,
    ) {
      drawFromShoe.call(this);
      const rank = ranks.shift();
      if (!rank) throw new Error("No test card remaining");
      return { rank, suit: "clubs" };
    });
    const host = player(connect);
    enteredRoom(host.request(createBlackjack));
    host.request({ type: "add_cpu" });
    host.request({ type: "start_blackjack" });
    host.request({ type: "blackjack_bet", round: 1, bet: 5 });
    vi.advanceTimersToNextTimer(); // CPU wager and deal
    vi.advanceTimersToNextTimer(); // Human turn opens
    const dealt = updatedRoom(host.inbox)?.blackjack;
    const cpu = dealt?.players[1];
    const bet = cpu?.hands[0]?.bet ?? 0;
    expect(cpu?.hands[0]?.cards.map(({ rank }) => rank)).toEqual(["8", "8"]);
    expect(bet).toBeGreaterThan(0);

    const handoff = blackjack(
      host.request({
        type: "blackjack_act",
        turnId: dealt?.turn?.id,
        action: "stand",
      }),
    );
    expect(handoff.turn?.playerId).toBe(cpu?.id);
    expect(handoff.players[1]?.hands).toHaveLength(1);
    vi.advanceTimersToNextTimer();
    const split = updatedRoom(host.inbox)?.blackjack;
    expect(split?.change).toEqual({
      type: "action",
      playerId: cpu?.id,
      action: "split",
      handIndex: 0,
    });
    expect(split?.players[1]).toMatchObject({
      chips: 100 - 2 * bet,
      hands: [
        { bet, cards: [{ rank: "8" }, { rank: "3" }] },
        { bet, cards: [{ rank: "8" }, { rank: "2" }] },
      ],
    });
  });

  it("publishes personality-driven wagers and a bold hit to both humans", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const ranks: BlackjackCard["rank"][] = [
      // Two humans, three CPUs and the dealer.
      "10",
      "10",
      "10",
      "10",
      "10",
      "5",
      "10",
      "9",
      "2",
      "2",
      "2",
      "10",
      // The bold CPU hits hard 12 against the five. The dealer draws to 18.
      "7",
      "3",
    ];
    vi.spyOn(BlackjackShoe.prototype, "draw").mockImplementation(function (
      this: BlackjackShoe,
    ) {
      drawFromShoe.call(this);
      const rank = ranks.shift();
      if (!rank) throw new Error("No test card remaining");
      return { rank, suit: "clubs" };
    });
    const host = player(connect);
    const guest = player(connect);
    const { room } = enteredRoom(host.request(createBlackjack));
    enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    for (let count = 0; count < 3; count += 1)
      host.request({ type: "add_cpu" });
    host.request({ type: "start_blackjack" });
    for (const human of [host, guest]) {
      human.request({ type: "blackjack_bet", round: 1, bet: 10 });
    }
    for (const human of [host, guest]) {
      vi.runAllTimers();
      const turnId = updatedRoom(human.inbox)?.blackjack?.turn?.id;
      expect(
        blackjack(
          human.request({ type: "blackjack_act", turnId, action: "stand" }),
        ).change,
      ).toMatchObject({ action: "stand" });
    }
    vi.runAllTimers();

    const settled = updatedRoom(host.inbox);
    expect(updatedRoom(guest.inbox)).toEqual(settled);
    expect(settled?.players.slice(2)).toMatchObject([
      { personality: "cautious" },
      { personality: "balanced" },
      { personality: "bold" },
    ]);
    expect(settled?.blackjack?.players.slice(2)).toMatchObject([
      {
        hands: [
          { bet: 4, cards: [{ rank: "10" }, { rank: "2" }], outcome: "loss" },
        ],
      },
      {
        hands: [
          { bet: 6, cards: [{ rank: "10" }, { rank: "2" }], outcome: "loss" },
        ],
      },
      {
        hands: [
          {
            bet: 11,
            cards: [{ rank: "10" }, { rank: "2" }, { rank: "7" }],
            outcome: "win",
          },
        ],
      },
    ]);
    expect(ranks).toHaveLength(0);
  });

  it("bets to close a growing human lead even after the leader stakes their chips", () => {
    vi.spyOn(Math, "random").mockReturnValue(0);
    const ranks: BlackjackCard["rank"][] = ["10", "10", "10", "K", "8", "9"];
    let draw = 0;
    vi.spyOn(BlackjackShoe.prototype, "draw").mockImplementation(function (
      this: BlackjackShoe,
    ) {
      drawFromShoe.call(this);
      const rank = ranks[draw % ranks.length];
      if (!rank) throw new Error("No test card remaining");
      draw += 1;
      return { rank, suit: "clubs" };
    });
    const host = player(connect);
    host.request({ ...createBlackjack, hands: 5 });
    host.request({ type: "add_cpu" });
    host.request({ type: "start_blackjack" });

    const wagers = [];
    for (let round = 1; round <= 5; round += 1) {
      const betting = blackjack(
        host.request({
          type: "blackjack_bet",
          round,
          bet: round === 5 ? 100 : 10,
        }),
      );
      if (round === 5) {
        expect(betting.players).toMatchObject([{ chips: 40 }, { chips: 48 }]);
      }
      vi.runAllTimers();
      const dealt = updatedRoom(host.inbox)?.blackjack;
      wagers.push(dealt?.players[1]?.hands[0]?.bet);
      host.request({
        type: "blackjack_act",
        turnId: dealt?.turn?.id,
        action: "stand",
      });
      vi.runAllTimers();
      const settled = updatedRoom(host.inbox)?.blackjack;
      expect(settled?.players).toMatchObject([
        { hands: [{ outcome: "win" }] },
        { hands: [{ outcome: "loss" }] },
      ]);
      if (round < 5) host.request({ type: "blackjack_next_round", round });
    }

    expect(wagers).toEqual([4, 8, 14, 26, 93]);
  });

  it("shows whole chip balances to both seats before and after an odd blackjack payout", () => {
    // This shoe gives the host A–J, the guest K–10 and the dealer Q–9.
    vi.spyOn(Math, "random").mockReturnValue(0);
    const host = player(connect);
    const guest = player(connect);
    const { room } = enteredRoom(host.request(createBlackjack));
    enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    host.request({ type: "start_blackjack" });
    const bet = { type: "blackjack_bet", round: 1 };
    host.request({ ...bet, bet: 5 });
    const dealt = blackjack(guest.request({ ...bet, bet: 1 }));
    vi.advanceTimersToNextTimer();
    const dealer = blackjack(
      guest.request({
        type: "blackjack_act",
        turnId: dealt.turn?.id,
        action: "stand",
      }),
    );
    expect(dealer).toMatchObject({
      phase: "dealer",
      players: [
        { chips: 95, hands: [{ bet: 5, outcome: null }] },
        { chips: 99, hands: [{ bet: 1, outcome: null }] },
      ],
    });
    expect(updatedRoom(host.inbox)?.blackjack).toEqual(dealer);

    vi.runAllTimers();
    const results = updatedRoom(host.inbox)?.blackjack;
    expect(results).toMatchObject({
      phase: "round_over",
      players: [
        { chips: 108, hands: [{ outcome: "blackjack" }] },
        { chips: 101, hands: [{ outcome: "win" }] },
      ],
    });
    expect(updatedRoom(guest.inbox)?.blackjack).toEqual(results);
  });

  it("starts and settles five hands, keeping dealer cards and commands under server control", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    const host = player(connect);
    const guest = player(connect);
    const observer = player(connect);
    const { room, playerId } = enteredRoom(
      host.request({ ...createBlackjack, hands: 5 }),
    );
    expect(room.autoStand).toBe(false);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    observer.request({ type: "list_rooms" });
    const start = { type: "start_blackjack" };
    const bet = { type: "blackjack_bet", round: 1, bet: 10 };
    const next = { type: "blackjack_next_round", round: 1 };
    expect(guest.request(start)).toMatchObject({ code: "host_only" });
    expect(guest.request(bet)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(observer.request(bet)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(blackjack(host.request(start))).toMatchObject({
      phase: "betting",
      round: 1,
    });
    expect(listedRooms(observer.inbox)).toMatchObject([{ status: "playing" }]);
    expect(host.request(start)).toMatchObject({ code: "room_already_playing" });
    expect(host.request({ type: "add_cpu" })).toMatchObject({
      code: "room_already_playing",
    });
    expect(
      observer.request({
        type: "join_room",
        code: room.code,
        nickname: "Iris",
      }),
    ).toMatchObject({ code: "room_already_playing" });
    for (const invalidBet of [0, 1.5, 101]) {
      expect(host.request({ ...bet, bet: invalidBet })).toMatchObject({
        code: "invalid_message",
      });
    }
    expect(host.request({ ...bet, round: 2 })).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(blackjack(host.request(bet))).toMatchObject({
      phase: "betting",
      players: [{ chips: 90 }, { chips: 100 }],
    });
    expect(host.request(bet)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    const first = blackjack(guest.request({ ...bet, bet: 4 }));
    expect(first).toMatchObject({
      phase: "playing",
      dealer: [{ rank: "J", suit: "spades" }, null],
      turn: {
        playerId,
        handIndex: 0,
        actions: [],
        remainingMs: null,
      },
    });
    expect(updatedRoom(host.inbox)?.blackjack).toEqual(first);
    const hit = {
      type: "blackjack_act",
      action: "hit",
      turnId: first.turn?.id,
    };
    expect(guest.request(hit)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(host.request(hit)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.advanceTimersToNextTimer();
    const ready = updatedRoom(host.inbox)?.blackjack?.turn;
    expect(ready).toMatchObject({
      actions: ["hit", "stand", "double", "split"],
      remainingMs: null,
    });
    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(2 * blackjackTurnMs);
    expect(updatedRoom(guest.inbox)?.blackjack?.turn).toEqual(ready);
    const second = blackjack(host.request(hit));
    expect(second.turn).toMatchObject({
      playerId: joined.playerId,
      remainingMs: null,
    });
    expect(guest.request(hit)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.advanceTimersToNextTimer();
    const doubling = blackjack(
      guest.request({
        type: "blackjack_act",
        action: "double",
        turnId: second.turn?.id,
      }),
    );
    expect(doubling).toMatchObject({
      phase: "dealer",
      dealer: [{ rank: "J" }, null],
    });
    expect(host.request(next)).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    vi.runAllTimers();
    const settled = updatedRoom(host.inbox)?.blackjack;
    expect(settled).toMatchObject({
      phase: "round_over",
      dealer: [{ rank: "J" }, { rank: "8" }],
      turn: null,
      players: [
        {
          chips: 90,
          hands: [
            {
              cards: [{ rank: "K" }, { rank: "10" }, { rank: "7" }],
              outcome: "loss",
            },
          ],
        },
        {
          chips: 92,
          hands: [
            {
              cards: [{ rank: "Q" }, { rank: "9" }, { rank: "6" }],
              bet: 8,
              outcome: "loss",
            },
          ],
        },
      ],
    });
    expect(guest.request(next)).toMatchObject({ code: "host_only" });
    for (let round = 2; round <= 5; round++) {
      expect(
        blackjack(host.request({ ...next, round: round - 1 })),
      ).toMatchObject({
        phase: "betting",
        round,
        dealer: [],
        turn: null,
      });
      host.request({ ...bet, round });
      let state = blackjack(guest.request({ ...bet, round }));
      while (state.turn) {
        vi.advanceTimersToNextTimer();
        const active = state.turn.playerId === playerId ? host : guest;
        state = blackjack(
          active.request({
            type: "blackjack_act",
            turnId: state.turn.id,
            action: "stand",
          }),
        );
      }
      vi.runAllTimers();
      expect(updatedRoom(host.inbox)?.blackjack?.phase).toBe(
        round === 5 ? "finished" : "round_over",
      );
    }
    const state = updatedRoom(host.inbox)?.blackjack;
    if (!state) throw new Error("Expected final standings");
    expect(updatedRoom(guest.inbox)?.blackjack).toEqual(state);
    expect(state.standings).toHaveLength(2);
    expect(state.standings[0]?.chips).toBeGreaterThanOrEqual(
      state.standings[1]?.chips ?? Infinity,
    );
    expect(listedRooms(observer.inbox)).toMatchObject([{ status: "finished" }]);
    expect(host.request({ ...next, round: 5 })).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    host.request({ type: "leave_room" });
    expect(updatedRoom(guest.inbox)?.blackjack).toEqual(state);
  });

  it.each([false, true])(
    "keeps a started seat through refresh and hands over hosting on seat expiry (auto-stand: %s)",
    (autoStand) => {
      vi.spyOn(Math, "random").mockReturnValue(0.999999);
      const host = player(connect);
      const guest = player(connect);
      const { room, playerId, token } = enteredRoom(
        host.request({ ...createBlackjack, autoStand }),
      );
      const joined = enteredRoom(
        guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
      );
      guest.close();
      expect(host.request({ type: "start_blackjack" })).toMatchObject({
        code: "blackjack_seats_not_ready",
      });
      const rejoinedGuest = player(connect);
      rejoinedGuest.request({
        type: "rejoin_room",
        code: room.code,
        token: joined.token,
      });
      host.request({ type: "start_blackjack" });
      const bet = { type: "blackjack_bet", round: 1, bet: 10 };
      host.request(bet);
      const initial = blackjack(rejoinedGuest.request(bet));
      expect(initial.turn?.playerId).toBe(playerId);

      host.close();
      const returning = player(connect);
      expect(
        enteredRoom(
          returning.request({ type: "rejoin_room", code: room.code, token }),
        ).room.blackjack,
      ).toEqual(initial);
      vi.advanceTimersByTime(grace);
      expect(updatedRoom(rejoinedGuest.inbox)?.players).toHaveLength(2);
      returning.close();
      vi.advanceTimersByTime(grace);
      const advanced = updatedRoom(rejoinedGuest.inbox);
      expect(advanced).toMatchObject({
        hostId: joined.playerId,
        blackjack: {
          players: [{ id: joined.playerId }],
        },
      });
      if (!autoStand) {
        vi.advanceTimersToNextTimer();
        const turn = updatedRoom(rejoinedGuest.inbox)?.blackjack?.turn;
        expect(turn).toMatchObject({
          playerId: joined.playerId,
          remainingMs: null,
          actions: expect.arrayContaining(["stand"]),
        });
        expect(vi.getTimerCount()).toBe(0);
        blackjack(
          rejoinedGuest.request({
            type: "blackjack_act",
            turnId: turn?.id,
            action: "stand",
          }),
        );
        vi.runAllTimers();
      }
      expect(updatedRoom(rejoinedGuest.inbox)?.blackjack).toMatchObject({
        phase: "round_over",
        turn: null,
      });
      expect(
        blackjack(
          rejoinedGuest.request({ type: "blackjack_next_round", round: 1 }),
        ).phase,
      ).toBe("betting");
    },
  );

  it("keeps the same deadline across rejoin and auto-stands once per expired turn", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    const host = player(connect);
    const guest = player(connect);
    const { room, playerId, token } = enteredRoom(
      host.request(createBlackjack),
    );
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    const update = {
      type: "update_room_settings",
      name: room.name,
      visibility: room.visibility,
      hands: room.hands,
      autoStand: true,
    };
    expect(host.request(update)).toMatchObject({ room: { autoStand: true } });
    host.request({ type: "start_blackjack" });
    expect(host.request({ ...update, autoStand: false })).toMatchObject({
      code: "room_already_playing",
    });
    const bet = { type: "blackjack_bet", round: 1, bet: 10 };
    host.request(bet);
    guest.request(bet);
    vi.advanceTimersToNextTimer();
    const firstTurn = updatedRoom(guest.inbox)?.blackjack?.turn;
    expect(firstTurn).toMatchObject({ playerId, remainingMs: blackjackTurnMs });
    expect(updatedRoom(host.inbox)?.blackjack?.turn).toEqual(firstTurn);

    vi.advanceTimersByTime(12_000);
    host.close();
    vi.advanceTimersByTime(1_000);
    const returning = player(connect);
    const restored = enteredRoom(
      returning.request({ type: "rejoin_room", code: room.code, token }),
    );
    expect(restored.room.blackjack?.turn).toEqual({
      ...firstTurn,
      remainingMs: blackjackTurnMs - 13_000,
    });
    expect(updatedRoom(guest.inbox)?.blackjack?.turn).toEqual(
      restored.room.blackjack?.turn,
    );
    vi.advanceTimersByTime(blackjackTurnMs - 13_001);
    expect(updatedRoom(guest.inbox)?.blackjack?.turn?.id).toBe(firstTurn?.id);
    vi.advanceTimersByTime(1);
    expect(updatedRoom(guest.inbox)?.blackjack?.turn).toMatchObject({
      playerId: joined.playerId,
      remainingMs: null,
    });
    vi.advanceTimersToNextTimer();

    const advanced = updatedRoom(guest.inbox)?.blackjack;
    expect(advanced?.turn).toMatchObject({
      playerId: joined.playerId,
      remainingMs: blackjackTurnMs,
    });
    expect(advanced?.players[0]?.hands[0]?.cards).toHaveLength(2);
    expect(
      returning.request({
        type: "blackjack_act",
        turnId: firstTurn?.id,
        action: "hit",
      }),
    ).toMatchObject({ code: "blackjack_action_unavailable" });
    vi.advanceTimersByTime(blackjackTurnMs);
    vi.runAllTimers();
    expect(updatedRoom(guest.inbox)?.blackjack).toMatchObject({
      phase: "round_over",
      turn: null,
    });
    expect(vi.getTimerCount()).toBe(0);
  });

  it("bets once per CPU per hand, plays their turns and publishes final standings", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    const host = player(connect);
    const observer = player(connect);
    const { playerId } = enteredRoom(
      host.request({ ...createBlackjack, hands: 5 }),
    );
    host.request({ type: "add_cpu" });
    const added = host.request({ type: "add_cpu" });
    if (added?.type !== "room_updated") throw new Error("Expected CPU seats");
    const cpuIds = added.room.players
      .filter(({ kind }) => kind === "cpu")
      .map(({ id }) => id);
    observer.request({ type: "list_rooms" });
    expect(
      blackjack(host.request({ type: "start_blackjack" })).players,
    ).toMatchObject([{ hands: [] }, { hands: [] }, { hands: [] }]);

    for (let round = 1; round <= 5; round += 1) {
      vi.runAllTimers();
      const betting = updatedRoom(host.inbox)?.blackjack;
      expect(betting).toMatchObject({
        phase: "betting",
        round,
        players: [
          { hands: [] },
          { hands: [{ cards: [] }] },
          { hands: [{ cards: [] }] },
        ],
      });
      const bets = betting?.players.slice(1).map(({ hands }) => hands[0]?.bet);
      if (round === 1) expect(bets).toEqual([8, 14]);
      for (const bet of bets ?? []) {
        expect(bet).toBeGreaterThanOrEqual(blackjackMinBet);
        expect(bet).toBeLessThanOrEqual(blackjackMaxBet);
      }
      const dealt = blackjack(
        host.request({ type: "blackjack_bet", round, bet: 10 }),
      );
      if (dealt.turn?.playerId === playerId) vi.advanceTimersToNextTimer();
      const afterHuman =
        dealt.turn?.playerId === playerId
          ? blackjack(
              host.request({
                type: "blackjack_act",
                turnId: dealt.turn.id,
                action: "stand",
              }),
            )
          : dealt;
      if (round === 1) {
        expect(afterHuman.turn?.playerId).toBe(cpuIds[0]);
        expect(
          host.request({
            type: "blackjack_act",
            turnId: afterHuman.turn?.id,
            action: "stand",
          }),
        ).toMatchObject({
          code: "blackjack_action_unavailable",
        });
        vi.advanceTimersByTime(700);
        expect(updatedRoom(host.inbox)?.blackjack).toEqual(afterHuman);
        vi.advanceTimersToNextTimer();
        expect(updatedRoom(host.inbox)?.blackjack?.turn?.playerId).toBe(
          cpuIds[1],
        );
      }
      vi.runAllTimers();

      const settled = updatedRoom(host.inbox)?.blackjack;
      expect(settled).toMatchObject({
        phase: round < 5 ? "round_over" : "finished",
        turn: null,
      });
      for (const cpu of settled?.players.slice(1) ?? []) {
        expect(cpu.hands).toHaveLength(1);
        expect(cpu.hands[0]?.outcome).not.toBeNull();
      }
      if (round < 5) host.request({ type: "blackjack_next_round", round });
    }
    expect(
      updatedRoom(host.inbox)?.blackjack?.standings.map(
        ({ playerId }) => playerId,
      ),
    ).toEqual(expect.arrayContaining([playerId, ...cpuIds]));
    expect(listedRooms(observer.inbox)).toMatchObject([
      { status: "finished", seatsTaken: 3 },
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("schedules a CPU turn when a departing human hands over control", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.999999);
    const host = player(connect);
    const { room } = enteredRoom(host.request(createBlackjack));
    host.request({ type: "add_cpu" });
    const guest = player(connect);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    const cpuId = joined.room.players.find(({ kind }) => kind === "cpu")?.id;
    host.request({ type: "start_blackjack" });
    const bet = { type: "blackjack_bet", round: 1, bet: 10 };
    host.request(bet);
    guest.request(bet);
    vi.advanceTimersToNextTimer();

    host.request({ type: "leave_room" });
    expect(updatedRoom(guest.inbox)).toMatchObject({
      hostId: joined.playerId,
      blackjack: { turn: { playerId: cpuId, remainingMs: null } },
    });
    vi.advanceTimersToNextTimer();
    expect(updatedRoom(guest.inbox)?.blackjack?.turn?.playerId).toBe(
      joined.playerId,
    );
  });

  it("cancels a queued CPU move when the last human leaves", () => {
    const host = player(connect);
    const observer = player(connect);
    enteredRoom(host.request(createBlackjack));
    observer.request({ type: "list_rooms" });
    host.request({ type: "add_cpu" });
    host.request({ type: "start_blackjack" });
    expect(vi.getTimerCount()).toBe(1);

    host.request({ type: "leave_room" });
    expect(vi.getTimerCount()).toBe(1); // Only the room expiry remains.
    expect(listedRooms(observer.inbox)).toEqual([]);
    vi.advanceTimersByTime(grace);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("deals to the remaining seats when a player leaves before betting", () => {
    const host = player(connect);
    const guest = player(connect);
    const { room, playerId } = enteredRoom(host.request(createBlackjack));
    guest.request({ type: "join_room", code: room.code, nickname: "Lee" });
    host.request({ type: "start_blackjack" });
    host.request({ type: "blackjack_bet", round: 1, bet: 100 });
    guest.request({ type: "leave_room" });
    const dealt = updatedRoom(host.inbox)?.blackjack;
    expect(dealt?.dealer.length).toBeGreaterThanOrEqual(2);
    expect(dealt).toMatchObject({
      players: [
        {
          id: playerId,
          hands: [{ bet: 100, cards: [expect.anything(), expect.anything()] }],
        },
      ],
    });
  });

  it("publishes public rooms, keeps private rooms out of the browser and never broadcasts seat tokens", () => {
    const browser = player(connect);
    expect(browser.request({ type: "list_rooms" })).toMatchObject({
      rooms: [],
    });
    const host = player(connect);
    const hidden = enteredRoom(
      host.request({ ...createBlackjack, visibility: "private" }),
    );
    expect(listedRooms(browser.inbox)).toEqual([]);
    const guest = player(connect);
    const joined = enteredRoom(
      guest.request({
        type: "join_room",
        code: hidden.room.code,
        nickname: "Lee",
      }),
    );
    expect(joined.room.players).toEqual([
      {
        id: hidden.playerId,
        nickname: "Rae",
        look: expect.any(String),
        kind: "human",
        connected: true,
      },
      {
        id: joined.playerId,
        nickname: "Lee",
        look: expect.any(String),
        kind: "human",
        connected: true,
      },
    ]);
    const [first, second] = joined.room.players;
    expect(first?.look).not.toBe(second?.look);
    expect(updatedRoom(host.inbox)).toEqual(joined.room);
    expect(JSON.stringify(host.inbox)).not.toContain(joined.token);
    expect(JSON.stringify(guest.inbox)).not.toContain(hidden.token);
    expect(listedRooms(browser.inbox)).toEqual([]);

    const visible = enteredRoom(player(connect).request(createBlackjack));
    expect(listedRooms(browser.inbox)).toEqual([
      {
        code: visible.room.code,
        name: createBlackjack.name,
        game: "blackjack",
        status: "waiting",
        seatsTaken: 1,
        seatCount: 7,
      },
    ]);
    expect(
      player(connect).request({
        type: "rejoin_room",
        code: visible.room.code,
        token: hidden.token,
      }),
    ).toMatchObject({ code: "seat_unavailable" });
  });

  it("publishes validated settings to members and updates the public browser when visibility changes", () => {
    const browser = player(connect);
    browser.request({ type: "list_rooms" });
    const host = player(connect);
    const { room } = enteredRoom(host.request(createBlackjack));
    const guest = player(connect);
    guest.request({ type: "join_room", code: room.code, nickname: "Lee" });
    const settings = {
      type: "update_room_settings",
      name: "  After Dinner  ",
      hands: 20,
      visibility: "private",
      autoStand: true,
    };
    const before = [...host.inbox];
    for (const outsider of [guest, browser]) {
      for (const request of [settings, { type: "add_cpu" }]) {
        expect(outsider.request(request)).toMatchObject({ code: "host_only" });
      }
    }
    expect(host.inbox).toEqual(before);
    expect(host.request({ ...settings, hands: 25 })).toMatchObject({
      code: "invalid_message",
    });
    expect(host.request({ ...settings, autoStand: "true" })).toMatchObject({
      code: "invalid_message",
    });

    const reply = host.request(settings);
    expect(reply).toMatchObject({
      type: "room_updated",
      room: {
        code: room.code,
        name: "After Dinner",
        hands: 20,
        visibility: "private",
        autoStand: true,
      },
    });
    expect(updatedRoom(guest.inbox)).toEqual(
      reply?.type === "room_updated" && reply.room,
    );
    expect(listedRooms(browser.inbox)).toEqual([]);
    expect(
      host.request({ ...settings, visibility: "public", autoStand: undefined }),
    ).toMatchObject({ room: { autoStand: true } });
    expect(listedRooms(browser.inbox)).toMatchObject([
      { code: room.code, name: "After Dinner", seatsTaken: 2 },
    ]);
    expect(host.request({ ...settings, autoStand: false })).toMatchObject({
      room: { autoStand: false },
    });
  });

  it("counts CPUs toward room capacity and lets only the host remove CPU seats", () => {
    const host = player(connect);
    const { room } = enteredRoom(host.request(createBlackjack));
    const browser = player(connect);
    browser.request({ type: "list_rooms" });
    const guest = player(connect);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    for (let index = 0; index < 5; index++) {
      expect(host.request({ type: "add_cpu" })).toMatchObject({
        type: "room_updated",
      });
    }
    const fullRoom = updatedRoom(guest.inbox);
    const cpu = fullRoom?.players.find(({ kind }) => kind === "cpu");
    expect(cpu).toEqual({
      id: expect.any(String),
      nickname: expect.any(String),
      look: expect.any(String),
      kind: "cpu",
      personality: "cautious",
    });
    if (!cpu) throw new Error("Expected a CPU seat");
    // Everyone aboard is a different passenger, and CPUs go by their own names.
    expect(new Set(fullRoom?.players.map(({ look }) => look)).size).toBe(7);
    for (const seat of fullRoom?.players ?? [])
      if (seat.kind === "cpu")
        expect(seat.nickname).toBe(passengerNames[seat.look]);
    expect(listedRooms(browser.inbox)).toMatchObject([{ seatsTaken: 7 }]);
    expect(host.request({ type: "add_cpu" })).toMatchObject({
      code: "room_full",
    });
    expect(
      browser.request({ type: "join_room", code: room.code, nickname: "Iris" }),
    ).toMatchObject({ code: "room_full" });
    expect(
      browser.request({ type: "rejoin_room", code: room.code, token: cpu.id }),
    ).toMatchObject({ code: "seat_unavailable" });

    const remove = { type: "remove_cpu", playerId: cpu.id };
    expect(guest.request(remove)).toMatchObject({ code: "host_only" });
    expect(
      host.request({ ...remove, playerId: joined.playerId }),
    ).toMatchObject({ code: "cpu_not_found" });
    expect(host.request(remove)).toMatchObject({ type: "room_updated" });
    expect(host.request(remove)).toMatchObject({ code: "cpu_not_found" });
    expect(updatedRoom(guest.inbox)?.players).toHaveLength(6);
    expect(updatedRoom(guest.inbox)?.players).not.toContainEqual(cpu);
    expect(listedRooms(browser.inbox)).toMatchObject([{ seatsTaken: 6 }]);
    expect(
      browser.request({ type: "join_room", code: room.code, nickname: "Iris" }),
    ).toMatchObject({ type: "room_entered" });
  });

  it.each(["leave", "disconnect"])(
    "hands over host duties past a CPU and cleans up after the last human exits by %s",
    (exit) => {
      const host = player(connect);
      const { room } = enteredRoom(host.request(createBlackjack));
      host.request({ type: "add_cpu" });
      const guest = player(connect);
      const joined = enteredRoom(
        guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
      );
      const browser = player(connect);
      browser.request({ type: "list_rooms" });

      host.request({ type: "leave_room" });
      expect(updatedRoom(guest.inbox)).toMatchObject({
        hostId: joined.playerId,
        players: [{ kind: "cpu" }, { id: joined.playerId }],
      });
      expect(guest.request({ type: "add_cpu" })).toMatchObject({
        type: "room_updated",
      });
      if (exit === "leave") {
        guest.request({ type: "leave_room" });
        expect(listedRooms(browser.inbox)).toMatchObject([{ seatsTaken: 0 }]);
      } else {
        guest.close();
        expect(listedRooms(browser.inbox)).toMatchObject([{ seatsTaken: 3 }]);
      }
      vi.advanceTimersByTime(grace);
      expect(listedRooms(browser.inbox)).toEqual([]);
    },
  );

  it("reclaims an identical seat before expiry and hands the host role over when the host leaves", () => {
    const host = player(connect);
    const { room, playerId, token } = enteredRoom(
      host.request(createBlackjack),
    );
    const guest = player(connect);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );

    host.close();
    expect(updatedRoom(guest.inbox)).toMatchObject({
      hostId: playerId,
      players: [{ connected: false }, { connected: true }],
    });
    vi.advanceTimersByTime(grace - 1);
    const returning = player(connect);
    expect(
      returning.request({ type: "rejoin_room", code: room.code, token }),
    ).toMatchObject({
      type: "room_entered",
      room: { hostId: playerId },
      playerId,
      token,
    });
    vi.advanceTimersByTime(1);
    expect(updatedRoom(guest.inbox)?.players).toHaveLength(2);

    expect(returning.request({ type: "leave_room" })).toMatchObject({
      type: "room_left",
    });
    expect(updatedRoom(guest.inbox)).toMatchObject({
      hostId: joined.playerId,
      players: [{ id: joined.playerId }],
    });
    expect(
      player(connect).request({ type: "rejoin_room", code: room.code, token }),
    ).toMatchObject({ code: "seat_unavailable" });
  });

  it("holds up to seven seats and releases disconnected seats after the grace period", () => {
    const host = player(connect);
    const { room, token } = enteredRoom(host.request(createBlackjack));
    const guests = Array.from({ length: 6 }, (_, index) =>
      enteredRoom(
        player(connect).request({
          type: "join_room",
          code: room.code,
          nickname: `Player ${index + 2}`,
        }),
      ),
    );
    host.close();
    const newcomer = player(connect);
    const request = {
      type: "join_room",
      code: room.code,
      nickname: "New player",
    };
    expect(newcomer.request(request)).toMatchObject({ code: "room_full" });
    vi.advanceTimersByTime(grace);
    expect(newcomer.request(request)).toMatchObject({
      type: "room_entered",
      room: { hostId: guests[0]?.playerId },
    });
    expect(
      player(connect).request({ type: "rejoin_room", code: room.code, token }),
    ).toMatchObject({ code: "seat_unavailable" });
  });

  it.each(["leave", "disconnect"])(
    "cleans up after the last player exits by %s and cancels cleanup when someone joins",
    (exit) => {
      const browser = player(connect);
      browser.request({ type: "list_rooms" });
      const host = player(connect);
      const { room } = enteredRoom(host.request(createBlackjack));
      host.request({ type: "leave_room" });
      expect(listedRooms(browser.inbox)).toMatchObject([
        { code: room.code, seatsTaken: 0 },
      ]);
      vi.advanceTimersByTime(grace - 1);

      const guest = player(connect);
      const joined = enteredRoom(
        guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
      );
      expect(joined.room.hostId).toBe(joined.playerId);
      vi.advanceTimersByTime(1);
      expect(listedRooms(browser.inbox)).toMatchObject([
        { code: room.code, seatsTaken: 1 },
      ]);
      if (exit === "leave") guest.request({ type: "leave_room" });
      else guest.close();
      vi.advanceTimersByTime(grace);
      expect(listedRooms(browser.inbox)).toEqual([]);
      expect(
        host.request({ type: "join_room", code: room.code, nickname: "Rae" }),
      ).toMatchObject({ code: "room_not_found" });
    },
  );

  it("keeps a single active connection per seat even when the earlier socket closes late", () => {
    const firstTab = player(connect);
    const { room, token, playerId } = enteredRoom(
      firstTab.request(createBlackjack),
    );
    const secondTab = player(connect);
    expect(
      secondTab.request({ type: "rejoin_room", code: room.code, token }),
    ).toMatchObject({ type: "room_entered", playerId });
    expect(firstTab.inbox.at(-1)).toEqual({
      type: "seat_replaced",
      requestId: null,
    });
    firstTab.close();
    vi.advanceTimersByTime(grace);
    const guest = player(connect);
    const joined = enteredRoom(
      guest.request({ type: "join_room", code: room.code, nickname: "Lee" }),
    );
    expect(joined.room.players).toMatchObject([
      { id: playerId, connected: true },
      { id: joined.playerId, connected: true },
    ]);
    expect(secondTab.request(createBlackjack)).toMatchObject({
      code: "already_seated",
    });
  });
});

describe("Pool rooms", () => {
  let connect: ReturnType<typeof createArcadeTransport>;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
    connect = createArcadeTransport();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  const createPool = {
    type: "create_room",
    game: "pool",
    name: "Sunday Pool",
    nickname: "Rae",
    visibility: "public",
  };
  const start = { type: "start_pool" };

  function enteredPool(reply: ServerMessage | undefined) {
    if (reply?.type !== "room_entered" || reply.room.game !== "pool") {
      throw new Error("Expected to enter a Pool room");
    }
    return { ...reply, room: reply.room };
  }

  function currentPool(client: ReturnType<typeof player>) {
    const update = client.inbox
      .filter((message) => message.type === "room_updated")
      .at(-1);
    if (update?.room.game !== "pool") throw new Error("Expected a Pool update");
    return update.room;
  }

  it("relays only the current shooter's throttled aim and plays the separate shot request", () => {
    const host = player(connect);
    const guest = player(connect);
    const outsider = player(connect);
    const {
      room: { code },
      playerId,
    } = enteredPool(host.request(createPool));
    const { token } = enteredPool(
      guest.request({ type: "join_room", code, nickname: "Lee" }),
    );
    host.request(start);
    const initial = currentPool(host).pool?.state;
    if (!initial) throw new Error("Expected a pool rack");
    const shot = {
      direction: { x: 1, y: 0 },
      power: 0.8,
      tipOffset: { x: 0.2, y: -0.4 },
    };
    const aim = { type: "pool_aim", revision: 0, shot };
    const updates = (client: ReturnType<typeof player>) =>
      client.inbox.filter((message) => message.type === "pool_aim_updated");
    guest.request(aim);
    outsider.request(aim);
    host.request({ ...aim, revision: 1 });
    expect(updates(guest)).toHaveLength(0);
    expect(host.request(aim)).toMatchObject({ type: "pool_aim_ack" });
    expect(updates(guest)).toEqual([
      { type: "pool_aim_updated", requestId: null, code, revision: 0, shot },
    ]);
    host.request({ ...aim, shot: { ...shot, power: 0.85 } });
    const finalAim = { ...shot, power: 0.9 };
    host.request({ ...aim, shot: finalAim });
    vi.advanceTimersByTime(64);
    expect(updates(guest)).toHaveLength(1);
    vi.advanceTimersByTime(1);
    expect(updates(guest).map(({ shot }) => shot)).toEqual([shot, finalAim]);
    expect(updates(host)).toHaveLength(0);
    expect(updates(outsider)).toHaveLength(0);

    const restored = player(connect);
    expect(
      enteredPool(restored.request({ type: "rejoin_room", code, token })).room
        .pool?.aim,
    ).toEqual(finalAim);
    vi.advanceTimersByTime(100);
    host.request({ ...aim, shot: null });
    expect(updates(restored).at(-1)?.shot).toBeNull();
    vi.advanceTimersByTime(100);
    host.request(aim);
    host.request({ ...aim, shot: finalAim });
    const actual = { ...shot, direction: { x: -1, y: 0 }, power: 0.05 };
    host.request({ type: "pool_shoot", revision: 0, shot: actual });
    const playback = currentPool(restored).pool?.playback;
    expect(playback?.frames).toEqual(
      recordPoolShot(initial, playerId, actual, false)?.frames,
    );
    expect(currentPool(restored).pool).not.toHaveProperty("aim");
    host.request({ ...aim, revision: 1 });
    vi.advanceTimersByTime(65);
    expect(updates(restored)).toHaveLength(2);
  });

  it("validates shot and placement intents, then broadcasts the same 8-ball turn", () => {
    const host = player(connect);
    const guest = player(connect);
    const created = enteredPool(host.request(createPool));
    const { code } = created.room;
    expect(host.request(start)).toMatchObject({ code: "pool_seats_not_ready" });
    expect(host.request({ type: "start_blackjack" })).toMatchObject({
      code: "blackjack_action_unavailable",
    });
    expect(
      host.request({
        type: "update_pool_room_settings",
        name: "Pool night",
        visibility: "private",
      }),
    ).toMatchObject({
      room: { name: "Pool night", visibility: "private" },
    });

    const joined = enteredPool(
      guest.request({ type: "join_room", code, nickname: "Lee" }),
    );
    expect(guest.request(start)).toMatchObject({ code: "host_only" });
    host.request(start);
    expect(currentPool(guest).pool).toMatchObject({
      revision: 0,
      state: { mode: "8-ball", turnId: created.playerId, isBreak: true },
    });
    expect(currentPool(guest).pool?.state.balls).toHaveLength(16);

    const shoot = {
      type: "pool_shoot",
      revision: 0,
      shot: {
        direction: { x: -1, y: 0 },
        power: 0.05,
        tipOffset: { x: 0.2, y: -0.4 },
      },
    };
    expect(guest.request(shoot)).toMatchObject({
      code: "pool_action_unavailable",
    });
    expect(
      host.request({
        ...shoot,
        shot: { ...shoot.shot, tipOffset: { x: 1, y: 1 } },
      }),
    ).toMatchObject({
      code: "invalid_message",
    });
    const place = {
      type: "pool_place_cue",
      revision: 0,
      position: { x: 0.45, y: 0.5 },
    };
    expect(
      host.request({ ...place, position: { x: 0.75, y: 0.5 } }),
    ).toMatchObject({ code: "pool_action_unavailable" });
    expect(host.request(place)).toMatchObject({
      room: { pool: { revision: 1 } },
    });
    expect(host.request(shoot)).toMatchObject({
      code: "pool_action_unavailable",
    });
    host.request({ ...shoot, revision: 1 });
    const watching = currentPool(host).pool;
    expect(watching).toEqual(currentPool(guest).pool);
    expect(watching).toMatchObject({
      revision: 2,
      state: { turnId: created.playerId, lastShot: null },
      playback: { startsAt: expect.any(Number) },
      shotSummary: {
        revision: 2,
        shooter: "Rae",
        firstContact: null,
        pocketed: [],
        fouls: ["no-contact"],
        next: "Ball in hand for Lee",
      },
      recentTurns: [],
    });
    const playback = watching?.playback;
    if (!playback) throw new Error("Expected a recorded shot");
    expect(playback.cameraSettlesAt - performance.now()).toBe(420);
    expect(playback.startsAt - playback.cameraSettlesAt).toBe(60);
    vi.advanceTimersByTime(420);
    guest.close();
    const holdingGuest = player(connect);
    expect(
      enteredPool(
        holdingGuest.request({
          type: "rejoin_room",
          code,
          token: joined.token,
        }),
      ).room.pool,
    ).toEqual(watching);
    expect(holdingGuest.request({ ...place, revision: 2 })).toMatchObject({
      code: "pool_action_unavailable",
    });
    vi.advanceTimersByTime(59);
    expect(currentPool(host).pool?.playback).toEqual(playback);
    vi.advanceTimersByTime(1);
    const half = Math.floor(playback.durationMs / 2);
    vi.advanceTimersByTime(half);
    for (const client of [host, holdingGuest]) {
      expect(client.request({ ...shoot, revision: 2 })).toMatchObject({
        code: "pool_action_unavailable",
      });
      expect(client.request({ ...place, revision: 2 })).toMatchObject({
        code: "pool_action_unavailable",
      });
    }
    holdingGuest.close();
    const resumedGuest = player(connect);
    const resumed = enteredPool(
      resumedGuest.request({ type: "rejoin_room", code, token: joined.token }),
    );
    expect(resumed.room.pool).toEqual(watching);
    vi.advanceTimersByTime(playback.durationMs - half - 1);
    expect(currentPool(host).pool).toHaveProperty("playback");
    vi.advanceTimersByTime(1);
    const fouled = currentPool(host);
    expect(fouled).toEqual(currentPool(resumedGuest));
    expect(fouled.pool).not.toHaveProperty("playback");
    expect(fouled.pool).toMatchObject({
      revision: 2,
      shotSummary: watching?.shotSummary,
      recentTurns: [],
      state: {
        turnId: joined.playerId,
        ballInHand: true,
        lastShot: { shooterId: created.playerId, fouls: ["no-contact"] },
      },
    });
    expect(fouled.pool?.state.balls.some(({ number }) => number === 0)).toBe(
      false,
    );
    expect(resumedGuest.request({ ...shoot, revision: 2 })).toMatchObject({
      code: "pool_action_unavailable",
    });
    vi.advanceTimersByTime(2_499);
    expect(resumedGuest.request({ ...place, revision: 2 })).toMatchObject({
      code: "pool_action_unavailable",
    });
    resumedGuest.close();
    const summaryGuest = player(connect);
    expect(
      enteredPool(
        summaryGuest.request({
          type: "rejoin_room",
          code,
          token: joined.token,
        }),
      ).room.pool,
    ).toEqual(fouled.pool);
    vi.advanceTimersByTime(1);
    expect(currentPool(summaryGuest).pool).not.toHaveProperty("shotSummary");
    expect(currentPool(summaryGuest).pool?.recentTurns).toEqual([
      watching?.shotSummary,
    ]);
    expect(summaryGuest.request({ ...place, revision: 2 })).toMatchObject({
      room: { pool: { revision: 3 } },
    });

    summaryGuest.close();
    const returning = player(connect);
    const restored = enteredPool(
      returning.request({ type: "rejoin_room", code, token: joined.token }),
    );
    expect(restored.room.pool).toEqual(currentPool(host).pool);
    expect(restored.room.pool?.state.balls[0]).toMatchObject({
      number: 0,
      position: place.position,
    });

    // Each foul exchanges seats. Cue placement and reconnect leave history intact.
    const shooters = [returning, host, returning];
    for (const [index, shooter] of shooters.entries()) {
      const revision = 3 + 2 * index;
      if (index > 0) shooter.request({ ...place, revision: revision - 1 });
      shooter.request({ ...shoot, revision });
      const replay = currentPool(host).pool?.playback;
      if (!replay) throw new Error("Expected a recorded shot");
      vi.advanceTimersByTime(
        replay.startsAt - performance.now() + replay.durationMs + 2_500,
      );
    }
    expect(
      currentPool(host).pool?.recentTurns.map(({ revision }) => revision),
    ).toEqual([8, 6, 4]);
    expect(currentPool(returning)).toEqual(currentPool(host));
  });

  it("lets the host seat a CPU that places the cue and shoots after thinking", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const host = player(connect);
    const { playerId } = enteredPool(host.request(createPool));
    host.request({ type: "add_cpu" });
    const firstCpu = currentPool(host).players.find(
      ({ kind }) => kind === "cpu",
    );
    if (!firstCpu) throw new Error("Expected a CPU seat");
    expect(firstCpu).toMatchObject({ personality: "balanced" });
    host.request({ type: "remove_cpu", playerId: firstCpu.id });
    expect(host.request(start)).toMatchObject({ code: "pool_seats_not_ready" });
    host.request({ type: "add_cpu" });
    const cpu = currentPool(host).players.find(({ kind }) => kind === "cpu");
    if (!cpu) throw new Error("Expected a replacement CPU seat");
    expect(cpu.id).not.toEqual(firstCpu.id);
    host.request(start);
    const shot = {
      direction: { x: -1, y: 0 },
      power: 0.05,
      tipOffset: { x: 0, y: 0 },
    };
    host.request({ type: "pool_shoot", revision: 0, shot });
    const humanPlayback = currentPool(host).pool?.playback;
    if (!humanPlayback) throw new Error("Expected the break playback");
    vi.advanceTimersByTime(
      humanPlayback.startsAt - performance.now() + humanPlayback.durationMs,
    );
    expect(currentPool(host).pool).toMatchObject({
      revision: 1,
      state: {
        turnId: cpu.id,
        ballInHand: true,
        lastShot: { shooterId: playerId },
      },
    });
    expect(
      host.request({ type: "pool_shoot", revision: 1, shot }),
    ).toMatchObject({
      code: "pool_action_unavailable",
    });
    vi.advanceTimersByTime(2_500 + 1_099);
    expect(currentPool(host).pool?.revision).toBe(1);
    vi.advanceTimersByTime(1);
    expect(currentPool(host).pool).toMatchObject({
      revision: 2,
      state: { turnId: cpu.id, ballInHand: true },
    });
    expect(currentPool(host).pool?.state.balls[0]?.number).toBe(0);
    const prepared = host.inbox.find(
      (message) => message.type === "pool_aim_updated",
    );
    const placedState = currentPool(host).pool?.state;
    expect(prepared).toMatchObject({ revision: 2, shot: expect.any(Object) });
    if (!prepared?.shot || !placedState)
      throw new Error("Expected a prepared CPU shot");
    vi.advanceTimersByTime(349);
    expect(currentPool(host).pool).not.toHaveProperty("playback");
    vi.advanceTimersByTime(1);
    const cpuPlayback = currentPool(host).pool?.playback;
    if (!cpuPlayback) throw new Error("Expected shared CPU shot playback");
    expect(cpuPlayback.frames).toEqual(
      recordPoolShot(placedState, cpu.id, prepared.shot, false)?.frames,
    );
    const cpuSummary = currentPool(host).pool?.shotSummary;
    expect(cpuSummary).toMatchObject({ shooter: cpu.nickname });
    vi.advanceTimersByTime(
      cpuPlayback.startsAt - performance.now() + cpuPlayback.durationMs,
    );
    expect(currentPool(host).pool?.shotSummary).toEqual(cpuSummary);
    expect(currentPool(host).pool?.state.lastShot).toMatchObject({
      shooterId: cpu.id,
      fouls: [],
    });
    host.request({ type: "leave_room" });
    vi.runAllTimers();
  });

  it("keeps the shot running when seats leave and resolves the remaining rack once", () => {
    const host = player(connect);
    const guest = player(connect);
    const third = player(connect);
    const browser = player(connect);
    browser.request({ type: "list_rooms" });
    const {
      room: { code },
    } = enteredPool(host.request(createPool));
    guest.request({ type: "join_room", code, nickname: "Lee" });
    const { playerId } = enteredPool(
      third.request({ type: "join_room", code, nickname: "Iris" }),
    );
    host.request(start);
    host.request({
      type: "pool_shoot",
      revision: 0,
      shot: {
        direction: { x: -1, y: 0 },
        power: 0.05,
        tipOffset: { x: 0, y: 0 },
      },
    });
    const watching = currentPool(third).pool;
    const playback = watching?.playback;
    if (!playback) throw new Error("Expected a recorded shot");
    host.request({ type: "leave_room" });
    guest.request({ type: "leave_room" });
    expect(currentPool(third)).toMatchObject({
      status: "playing",
      hostId: playerId,
      pool: {
        ...watching,
        shotSummary: { ...watching?.shotSummary, next: "Iris wins by forfeit" },
      },
    });
    expect(listedRooms(browser.inbox)).toMatchObject([
      { status: "playing", seatsTaken: 1 },
    ]);
    vi.advanceTimersByTime(
      playback.startsAt - performance.now() + playback.durationMs,
    );
    expect(currentPool(third).pool?.shotSummary).toMatchObject({
      shooter: "Rae",
      next: "Iris wins by forfeit",
    });
    vi.advanceTimersByTime(2_500);
    expect(currentPool(third)).toMatchObject({
      status: "finished",
      pool: {
        revision: 1,
        state: { winnerId: playerId, turnId: null, playerIds: [playerId] },
      },
    });
    expect(currentPool(third).pool).not.toHaveProperty("playback");
    expect(listedRooms(browser.inbox)).toMatchObject([
      { status: "finished", seatsTaken: 1 },
    ]);
  });

  it("fills six 9-ball seats, holds a disconnected turn and advances the rotation on expiry", () => {
    const host = player(connect);
    const browser = player(connect);
    browser.request({ type: "list_rooms" });
    const {
      room: { code },
    } = enteredPool(host.request(createPool));
    const guests = Array.from({ length: 5 }, (_, index) => {
      const client = player(connect);
      const joined = enteredPool(
        client.request({
          type: "join_room",
          code,
          nickname: `Guest ${index + 1}`,
        }),
      );
      return { client, ...joined };
    });
    expect(listedRooms(browser.inbox)).toEqual([
      {
        code,
        name: createPool.name,
        game: "pool",
        status: "waiting",
        seatCount: 6,
        seatsTaken: 6,
      },
    ]);
    const join = { type: "join_room", code, nickname: "Late guest" };
    expect(player(connect).request(join)).toMatchObject({ code: "room_full" });
    host.request(start);
    expect(currentPool(host).pool?.state).toMatchObject({
      mode: "9-ball",
      isBreak: true,
    });
    expect(currentPool(host).pool?.state.balls).toHaveLength(10);
    expect(player(connect).request(join)).toMatchObject({
      code: "room_already_playing",
    });
    const [first, second, third, fourth, last] = guests;
    if (!first || !second || !third || !fourth || !last)
      throw new Error("Missing guests");
    host.request({ type: "leave_room" });
    expect(currentPool(last.client)).toMatchObject({
      hostId: first.playerId,
      pool: { state: { turnId: first.playerId } },
    });
    first.client.close();
    vi.advanceTimersByTime(grace - 1);
    expect(currentPool(last.client).pool?.state.turnId).toBe(first.playerId);
    vi.advanceTimersByTime(1);
    expect(currentPool(last.client)).toMatchObject({
      hostId: second.playerId,
      pool: { state: { turnId: second.playerId } },
    });
    for (const { client } of [second, third, fourth])
      client.request({ type: "leave_room" });
    expect(currentPool(last.client)).toMatchObject({
      status: "finished",
      hostId: last.playerId,
      pool: {
        state: {
          mode: "9-ball",
          winnerId: last.playerId,
          turnId: null,
          playerIds: [last.playerId],
        },
      },
    });
    expect(listedRooms(browser.inbox)).toMatchObject([
      { status: "finished", seatsTaken: 1 },
    ]);
  });
});

describe("Air hockey rooms", () => {
  const createHockey = {
    type: "create_room",
    game: "air_hockey",
    nickname: "Rae",
    name: "Center Ice",
    visibility: "public",
  };

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        "setTimeout",
        "clearTimeout",
        "setInterval",
        "clearInterval",
        "performance",
      ],
    });
  });

  afterEach(() => vi.useRealTimers());

  function setup() {
    const connect = createArcadeTransport(
      new RoomDirectory("regular", undefined, grace, true),
    );
    const host = player(connect);
    const guest = player(connect);
    const entered = host.request(createHockey);
    if (entered?.type !== "room_entered")
      throw new Error("Expected the host to enter");
    const { code } = entered.room;
    expect(host.request({ type: "start_air_hockey" })).toMatchObject({
      code: "air_hockey_seats_not_ready",
    });
    const joined = guest.request({ type: "join_room", code, nickname: "Lee" });
    if (joined?.type !== "room_entered")
      throw new Error("Expected the guest to enter");
    expect(guest.request({ type: "start_air_hockey" })).toMatchObject({
      code: "host_only",
    });
    expect(host.request({ type: "start_air_hockey" })).toMatchObject({
      type: "room_updated",
      room: {
        status: "playing",
        airHockey: { frame: { tick: 0, score: [0, 0] } },
      },
    });
    return { connect, host, guest, code, token: joined.token };
  }

  function frames(client: ReturnType<typeof player>) {
    return client.inbox.filter(
      (message) => message.type === "air_hockey_frame",
    );
  }

  it("seats one CPU, keeps it through rejoin, and closes when the human seat expires", () => {
    const connect = createArcadeTransport(
      new RoomDirectory("regular", undefined, grace, true),
    );
    const host = player(connect);
    const observer = player(connect);
    const entered = host.request(createHockey);
    if (entered?.type !== "room_entered")
      throw new Error("Expected the host to enter");
    const { code } = entered.room;
    const add = { type: "add_cpu" };
    const added = host.request(add);
    if (added?.type !== "room_updated" || added.room.game !== "air_hockey")
      throw new Error("Expected Air hockey seats");
    const cpu = added.room.players[1];
    expect(cpu).toMatchObject({ kind: "cpu" });
    expect(host.request(add)).toMatchObject({ code: "room_full" });
    expect(
      observer.request({ type: "join_room", code, nickname: "Lee" }),
    ).toMatchObject({ code: "room_full" });
    const remove = { type: "remove_cpu", playerId: cpu?.id };
    expect(host.request(remove)).toMatchObject({
      room: { players: [{ id: entered.playerId }] },
    });
    expect(host.request({ type: "start_air_hockey" })).toMatchObject({
      code: "air_hockey_seats_not_ready",
    });
    host.request(add);
    expect(host.request({ type: "start_air_hockey" })).toMatchObject({
      room: { status: "playing" },
    });
    vi.advanceTimersByTime(500);
    host.close();
    vi.advanceTimersByTime(3_000);
    const returning = player(connect);
    expect(
      returning.request({ type: "rejoin_room", code, token: entered.token }),
    ).toMatchObject({
      type: "room_entered",
      room: {
        hostId: entered.playerId,
        status: "playing",
        airHockey: { frame: { score: [0, 0] } },
        players: [{ id: entered.playerId }, { kind: "cpu" }],
      },
    });
    vi.advanceTimersByTime(3_000);
    expect(frames(returning).at(-1)?.frame.score[1]).toBeGreaterThan(0);
    returning.close();
    vi.advanceTimersByTime(grace);
    expect(observer.request({ type: "list_rooms" })).toMatchObject({
      rooms: [],
    });
  });

  it("streams the same fixed-step positions to both seats with compact movement replies", () => {
    const { connect, host, guest, code } = setup();
    const outsider = player(connect);
    const move = { type: "air_hockey_move", rally: 0, target: { x: 5, y: 5 } };
    expect(outsider.request(move)).toMatchObject({
      code: "air_hockey_action_unavailable",
    });
    expect(host.request({ ...move, score: [7, 0] })).toMatchObject({
      code: "invalid_message",
    });
    expect(guest.request(move)).toMatchObject({ type: "air_hockey_move_ack" });
    vi.advanceTimersByTime(1_000);
    expect(frames(guest)).toEqual(frames(host));
    expect(frames(guest)).toHaveLength(29);
    expect(frames(host).at(-1)).toMatchObject({
      code,
      frame: {
        tick: 58,
        mallets: [{ x: 0 }, { x: 0.513, y: -0.087 }],
        score: [0, 0],
      },
    });

    expect(
      host.request({
        type: "air_hockey_move",
        rally: 0,
        target: { x: 0, y: 0 },
      }),
    ).toMatchObject({ type: "air_hockey_move_ack" });
    vi.advanceTimersByTime(800);
    const results = host.inbox.filter(
      (message) =>
        message.type === "room_updated" &&
        message.room.game === "air_hockey" &&
        message.room.airHockey?.frame.score[0] === 1,
    );
    expect(results).toHaveLength(2);
    expect(host.request(move)).toMatchObject({
      code: "air_hockey_action_unavailable",
    });
    expect(host.request({ ...move, rally: 1 })).toMatchObject({
      type: "air_hockey_move_ack",
    });
    expect(results[0]).toMatchObject({
      room: {
        airHockey: { frame: { lastGoal: 0, serveTicks: expect.any(Number) } },
      },
    });
    expect(results[1]).toMatchObject({
      room: { airHockey: { frame: { serveTicks: 0, puck: { x: 0, y: 0 } } } },
    });
  });

  it("publishes a neutral face-off to both seats and rejects moves from the stalled rally", () => {
    const { host, guest } = setup();
    const move = { type: "air_hockey_move", rally: 0 };
    const aim = { ...move, target: { x: -0.07, y: 0.2845 } };
    guest.request({ ...move, target: { x: 0.405, y: -0.922 } });
    host.request(aim);
    vi.advanceTimersByTime(400);
    host.request({ ...aim, push: true });
    vi.advanceTimersByTime(4_700);

    function faceOffUpdates(client: typeof host) {
      return client.inbox.filter(
        (message) =>
          message.type === "room_updated" &&
          message.room.game === "air_hockey" &&
          message.room.airHockey?.frame.rally === 1,
      );
    }

    const updates = faceOffUpdates(host);
    expect(updates).toHaveLength(2);
    expect(faceOffUpdates(guest)).toEqual(updates);
    expect(updates[0]).toMatchObject({
      room: {
        status: "playing",
        airHockey: {
          frame: {
            score: [0, 0],
            puck: { x: 0, y: 0 },
            lastGoal: null,
            serveTicks: 15,
          },
        },
      },
    });
    expect(updates[1]).toMatchObject({
      room: { airHockey: { frame: { serveTicks: 0 } } },
    });
    expect(host.request({ ...aim, push: true })).toMatchObject({
      code: "air_hockey_action_unavailable",
    });
    expect(host.request({ ...aim, rally: 1 })).toMatchObject({
      type: "air_hockey_move_ack",
    });
  });

  it("publishes the seventh goal and stops the match clock", () => {
    const { connect, host, guest, code } = setup();
    const browser = player(connect);
    for (let rally = 0; rally < 7; rally += 1) {
      guest.request({
        type: "air_hockey_move",
        rally,
        target: { x: 0.5, y: -0.7 },
      });
      vi.advanceTimersByTime(250);
      host.request({ type: "air_hockey_move", rally, target: { x: 0, y: 0 } });
      vi.advanceTimersByTime(750);
    }
    expect(host.inbox.at(-1)).toMatchObject({
      type: "room_updated",
      room: {
        code,
        status: "finished",
        airHockey: { frame: { winner: 0, score: [7, 0] } },
      },
    });
    expect(browser.request({ type: "list_rooms" })).toMatchObject({
      rooms: [
        {
          code,
          status: "finished",
          game: "air_hockey",
          seatsTaken: 2,
          seatCount: 2,
        },
      ],
    });
    const finished = frames(host).length;
    vi.advanceTimersByTime(1_000);
    expect(frames(host)).toHaveLength(finished);
  });

  it("ends both push shots after a short burst and enforces a cooldown per seat", () => {
    const { host, guest } = setup();
    const hostPush = {
      type: "air_hockey_move",
      rally: 0,
      target: { x: 0, y: 0.7 },
      push: true,
    };
    const guestPush = { ...hostPush, target: { x: 0, y: -0.7 } };
    expect(host.request(hostPush)).toMatchObject({
      type: "air_hockey_move_ack",
    });
    vi.advanceTimersByTime(100);
    expect(frames(host).at(-1)?.frame.mallets[0].y).toBeCloseTo(0.48, 2);

    host.request(hostPush);
    guest.request(guestPush);
    vi.advanceTimersByTime(110);
    const recovered = frames(host).at(-1)?.frame;
    expect(recovered?.mallets[0].y).toBeCloseTo(0.7, 4);
    expect(frames(host).some(({ frame }) => frame.mallets[1].y >= -0.481)).toBe(
      true,
    );
    expect(frames(guest)).toEqual(frames(host));

    vi.advanceTimersByTime(150);
    host.request(hostPush);
    vi.advanceTimersByTime(100);
    expect(frames(host).at(-1)?.frame.mallets[0].y).toBeLessThan(0.6);
  });

  it("freezes during reconnect and ends on seat expiry without sending further frames", () => {
    const { connect, host, guest, code, token } = setup();
    vi.advanceTimersByTime(190);
    guest.close();
    const frozenFrameCount = frames(host).length;
    vi.advanceTimersByTime(250);
    expect(frames(host)).toHaveLength(frozenFrameCount);
    const paused = host.inbox.at(-1);
    if (paused?.type !== "room_updated" || paused.room.game !== "air_hockey")
      throw new Error("Expected match pause");
    const returning = player(connect);
    expect(
      returning.request({ type: "rejoin_room", code, token }),
    ).toMatchObject({
      type: "room_entered",
      room: { airHockey: paused.room.airHockey },
    });
    vi.advanceTimersByTime(250);
    expect(frames(host).length).toBeGreaterThan(frozenFrameCount);
    returning.close();
    vi.advanceTimersByTime(grace);
    expect(host.inbox.at(-1)).toMatchObject({
      type: "room_updated",
      room: {
        status: "finished",
        airHockey: { frame: { winner: 0, lastGoal: null } },
      },
    });
    const finishedFrameCount = frames(host).length;
    vi.advanceTimersByTime(1_000);
    expect(frames(host)).toHaveLength(finishedFrameCount);
  });
});
