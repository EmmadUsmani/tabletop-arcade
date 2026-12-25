import {
  debugWebSocketPath,
  type Emote,
  type PoolShot,
  type RoomError,
  type RoomListing,
  type RoomSnapshot,
  roomCodeSchema,
  type SeatClaim,
  seatClaimSchema,
  type Vector2,
  webSocketPath,
} from "@tabletop-arcade/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import { AirHockeyUpdates } from "./airHockeyUpdates";
import { BlackjackUpdates } from "./blackjackUpdates";
import {
  type ConnectionStatus,
  connectArcade,
  type RoomIntent,
} from "./transport";

const roomErrors: Record<RoomError, string> = {
  invalid_message: "Check the room details and try again.",
  already_seated: "Leave your current room before joining another.",
  room_not_found:
    "That room couldn't be found. Check the code or join a public room.",
  room_full: "All seats in that room are taken.",
  seat_unavailable:
    "Your previous seat is no longer available. You can try joining again.",
  host_only: "Only the host can do that.",
  room_already_playing: "This room has already started.",
  cpu_not_found: "That CPU seat is no longer available.",
  blackjack_seats_not_ready: "Wait for players to reconnect before starting.",
  blackjack_action_unavailable: "That action is no longer available.",
  pool_seats_not_ready:
    "Pool needs two or more seats. Add a CPU or wait for players to reconnect.",
  pool_action_unavailable:
    "That Pool action is unavailable. Check the turn or cue ball position.",
  air_hockey_seats_not_ready:
    "Fill both Air hockey seats and wait for players to reconnect before starting.",
  air_hockey_action_unavailable: "That Air hockey action is unavailable.",
};

type Membership = {
  room: RoomSnapshot;
  playerId: string;
  blackjack: BlackjackUpdates | null;
  airHockey: AirHockeyUpdates | null;
};
export type RoomAction = Exclude<RoomIntent, { type: "list_rooms" }>;

export function roomLink(code?: string) {
  const url = new URL(window.location.href);
  url.hash = "";
  if (code) url.searchParams.set("room", code);
  else url.searchParams.delete("room");
  return url;
}

function readSeat(seatKey: string) {
  try {
    const stored = sessionStorage.getItem(seatKey);
    return stored
      ? seatClaimSchema.safeParse(JSON.parse(stored)).data
      : undefined;
  } catch {
    return undefined;
  }
}

function storeSeat(seatKey: string, seat?: SeatClaim) {
  try {
    if (seat) sessionStorage.setItem(seatKey, JSON.stringify(seat));
    else sessionStorage.removeItem(seatKey);
  } catch {
    // The current tab can still reconnect using its in-memory seat.
  }
}

function readInitialRoom(seatKey: string) {
  const linkCode = new URLSearchParams(window.location.search).get("room");
  const code = roomCodeSchema.safeParse(linkCode?.trim().toUpperCase()).data;
  const savedSeat = readSeat(seatKey);
  return {
    code,
    seat: linkCode === null || code === savedSeat?.code ? savedSeat : undefined,
    notice:
      linkCode !== null && !code ? "That room link has an invalid code." : "",
  };
}

export function useRooms(
  debug: boolean,
  onEmote?: (playerId: string, emote: Emote) => void,
) {
  const heard = useRef(onEmote);
  heard.current = onEmote;
  const seatKey = debug ? "tabletop-arcade-debug-seat" : "tabletop-arcade-seat";
  const [initial] = useState(() => readInitialRoom(seatKey));
  const [connection, setConnection] = useState<ConnectionStatus>("connecting");
  const [invite, setInvite] = useState(initial.code);
  const [membership, setMembership] = useState<Membership>();
  const latestMembership = useRef<Membership>(undefined);
  const [rooms, setRooms] = useState<RoomListing[]>();
  const [browserError, setBrowserError] = useState("");
  const [notice, setNotice] = useState(initial.notice);
  const [busy, setBusy] = useState(false);
  const [restoring, setRestoring] = useState(!!initial.seat);
  const transport = useRef<ReturnType<typeof connectArcade>>(null);
  const seat = useRef(initial.seat);
  const pending = useRef(false);
  const malletRequest = useRef<Promise<unknown>>(null);
  const localTimeForServerTime = useCallback(
    (serverTime: number) =>
      transport.current?.localTimeForServerTime(serverTime) ??
      performance.now(),
    [],
  );

  const clearSeat = useCallback(() => {
    seat.current = undefined;
    storeSeat(seatKey);
    latestMembership.current = undefined;
    setMembership(undefined);
  }, [seatKey]);

  const updateRoom = useCallback((room: RoomSnapshot) => {
    const current = latestMembership.current;
    if (current?.room.code !== room.code) return;
    let blackjack = current.blackjack;
    if (room.game === "blackjack" && room.blackjack) {
      if (blackjack) blackjack.publish(room.blackjack);
      else blackjack = new BlackjackUpdates(room.blackjack);
    }
    let airHockey = current.airHockey;
    if (room.game === "air_hockey" && room.airHockey) {
      if (airHockey) airHockey.refresh(room.airHockey.frame);
      else airHockey = new AirHockeyUpdates(room.airHockey.frame);
    }
    const updated = { ...current, room, blackjack, airHockey };
    latestMembership.current = updated;
    setMembership(updated);
  }, []);

  const moveMallet = useCallback((target: Vector2, push?: true) => {
    const client = transport.current;
    const room = latestMembership.current?.room;
    if (
      !client ||
      !room ||
      room.game !== "air_hockey" ||
      !room.airHockey ||
      room.status !== "playing" ||
      room.debugAutoplay ||
      pending.current ||
      malletRequest.current
    )
      return false;

    const sending = client.request({
      type: "air_hockey_move",
      rally: room.airHockey.frame.rally,
      target,
      push,
    });
    malletRequest.current = sending;
    void sending
      .catch(() => {})
      .finally(() => {
        if (malletRequest.current === sending) malletRequest.current = null;
      });
    return true;
  }, []);

  const sendPoolAim = useCallback((revision: number, shot: PoolShot | null) => {
    const room = latestMembership.current?.room;
    if (room?.game === "pool" && room.pool?.revision === revision) {
      void transport.current
        ?.request({ type: "pool_aim", revision, shot })
        .catch(() => {});
    }
  }, []);

  const emote = useCallback((emote: Emote) => {
    void transport.current
      ?.request({ type: "emote", emote })
      .then((reply) => {
        if (reply.type === "player_emoted")
          heard.current?.(reply.playerId, reply.emote);
      })
      .catch(() => {});
  }, []);

  const act = useCallback(
    async (intent: RoomAction) => {
      const client = transport.current;
      if (!client || pending.current) return;

      pending.current = true;
      setBusy(true);
      setNotice("");
      try {
        const reply = await client.request(intent);
        if (transport.current !== client) return;

        switch (reply.type) {
          case "room_entered": {
            const { room, playerId, token } = reply;
            seat.current = { code: room.code, token };
            storeSeat(seatKey, seat.current);
            const code = room.solo ? undefined : room.code;
            window.history.replaceState(null, "", roomLink(code));
            setInvite(code);
            const entered = {
              room,
              playerId,
              blackjack:
                room.game === "blackjack" && room.blackjack
                  ? new BlackjackUpdates(room.blackjack)
                  : null,
              airHockey:
                room.game === "air_hockey" && room.airHockey
                  ? new AirHockeyUpdates(room.airHockey.frame)
                  : null,
            };
            latestMembership.current = entered;
            setMembership(entered);
            break;
          }
          case "room_left":
            clearSeat();
            window.history.replaceState(null, "", roomLink());
            setInvite(undefined);
            break;
          case "room_updated":
            updateRoom(reply.room);
            break;
          case "error":
            if (intent.type === "rejoin_room") clearSeat();
            setNotice(
              debug && reply.code === "room_not_found"
                ? "That debug room couldn't be found. Check the invite link."
                : roomErrors[reply.code],
            );
            break;
        }
        return reply;
      } catch (error) {
        if (transport.current === client) {
          setNotice(
            error instanceof Error
              ? error.message
              : "Try again after reconnecting.",
          );
        }
      } finally {
        if (transport.current === client) {
          pending.current = false;
          setBusy(false);
          setRestoring(false);
        }
      }
    },
    [clearSeat, debug, seatKey, updateRoom],
  );

  useEffect(() => {
    const url = new URL(
      debug ? debugWebSocketPath : webSocketPath,
      window.location.href,
    );
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const client = connectArcade(
      url,
      (status) => {
        setConnection(status);
        if (status !== "connected") return;

        if (!debug) {
          setBrowserError("");
          void client
            .request({ type: "list_rooms" })
            .then((reply) => {
              if (transport.current !== client) return;
              if (reply.type === "rooms_listed") setRooms(reply.rooms);
              else setBrowserError("The public room list is unavailable.");
            })
            .catch(() => {
              if (transport.current === client)
                setBrowserError("The public room list is unavailable.");
            });
        }
        if (seat.current) void act({ type: "rejoin_room", ...seat.current });
      },
      (message) => {
        switch (message.type) {
          case "rooms_listed":
            setRooms(message.rooms);
            setBrowserError("");
            break;
          case "room_updated":
            updateRoom(message.room);
            break;
          case "air_hockey_frame": {
            const current = latestMembership.current;
            if (current?.room.code === message.code)
              current.airHockey?.publish(message.frame);
            break;
          }
          case "pool_aim_updated": {
            const room = latestMembership.current?.room;
            if (
              room?.game === "pool" &&
              room.code === message.code &&
              room.pool?.revision === message.revision &&
              !room.pool.playback
            ) {
              updateRoom({
                ...room,
                pool: { ...room.pool, aim: message.shot ?? undefined },
              });
            }
            break;
          }
          case "player_emoted":
            if (latestMembership.current?.room.code === message.code)
              heard.current?.(message.playerId, message.emote);
            break;
          case "seat_replaced":
            clearSeat();
            setNotice("This seat is now open in another tab.");
            break;
        }
      },
    );
    transport.current = client;

    return () => {
      transport.current = null;
      pending.current = false;
      malletRequest.current = null;
      client.close();
    };
  }, [act, clearSeat, debug, updateRoom]);

  return {
    act,
    browserError,
    busy,
    connection,
    emote,
    invite,
    localTimeForServerTime,
    membership,
    moveMallet,
    notice,
    restoring,
    rooms,
    sendPoolAim,
  };
}
