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
      { id: hidden.playerId, nickname: "Rae", connected: true },
      { id: joined.playerId, nickname: "Lee", connected: true },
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
