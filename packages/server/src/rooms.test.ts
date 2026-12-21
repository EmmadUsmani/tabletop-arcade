import {
  type ServerMessage,
  serverMessageSchema,
} from "@tabletop-arcade/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RoomDirectory } from "./rooms";
import { createArcadeTransport } from "./transport";

const grace = 60_000;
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
  if (reply?.type !== "room_entered")
    throw new Error("Expected to enter a room");
  return reply;
}

function updatedRoom(inbox: ServerMessage[]) {
  const lastUpdate = inbox
    .filter((message) => message.type === "room_updated")
    .at(-1);
  return lastUpdate?.room;
}

function listedRooms(inbox: ServerMessage[]) {
  const lastListing = inbox
    .filter((message) => message.type === "rooms_listed")
    .at(-1);
  return lastListing?.rooms;
}

describe("blackjack rooms", () => {
  let connect: ReturnType<typeof createArcadeTransport>;

  beforeEach(() => {
    vi.useFakeTimers();
    connect = createArcadeTransport(new RoomDirectory(undefined, grace));
  });

  afterEach(() => vi.useRealTimers());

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
      { id: hidden.playerId, nickname: "Rae", kind: "human", connected: true },
      { id: joined.playerId, nickname: "Lee", kind: "human", connected: true },
    ]);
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

    const reply = host.request(settings);
    expect(reply).toMatchObject({
      type: "room_updated",
      room: {
        code: room.code,
        name: "After Dinner",
        hands: 20,
        visibility: "private",
      },
    });
    expect(updatedRoom(guest.inbox)).toEqual(
      reply?.type === "room_updated" && reply.room,
    );
    expect(listedRooms(browser.inbox)).toEqual([]);
    host.request({ ...settings, visibility: "public" });
    expect(listedRooms(browser.inbox)).toMatchObject([
      { code: room.code, name: "After Dinner", seatsTaken: 2 },
    ]);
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
      nickname: "CPU 1",
      kind: "cpu",
    });
    if (!cpu) throw new Error("Expected a CPU seat");
    expect(
      fullRoom?.players
        .filter(({ kind }) => kind === "cpu")
        .map(({ nickname }) => nickname),
    ).toEqual(["CPU 1", "CPU 2", "CPU 3", "CPU 4", "CPU 5"]);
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
