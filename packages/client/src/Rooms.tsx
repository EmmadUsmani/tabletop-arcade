import {
  blackjackHandCounts,
  blackjackHandsSchema,
  blackjackSeatCount,
  nicknameSchema,
  type RoomListing,
  type RoomSnapshot,
  roomCodeSchema,
  roomNameSchema,
} from "@tabletop-arcade/shared";
import { type FormEvent, useEffect, useRef, useState } from "react";
import type { RoomIntent } from "./transport";
import { roomLink } from "./useRooms";

interface EntryProps {
  act: (
    intent: Extract<RoomIntent, { type: "create_room" | "join_room" }>,
  ) => void;
  invite?: string;
  disabled: boolean;
  notice: string;
  rooms?: RoomListing[];
  browserError: string;
}

export function RoomEntry({
  act,
  invite,
  disabled,
  notice,
  rooms,
  browserError,
}: EntryProps) {
  const [mode, setMode] = useState<"create" | "join">("create");
  const [error, setError] = useState("");
  const nicknameInput = useRef<HTMLInputElement>(null);
  const joinMode = !!invite || mode === "join";

  function getNickname() {
    const value = nicknameSchema.safeParse(nicknameInput.current?.value);
    if (value.success) return value.data;
    setError("Enter a nickname of 1–24 characters.");
    nicknameInput.current?.focus();
  }

  function join(code: string) {
    const nickname = getNickname();
    if (!nickname) return;
    setError("");
    act({ type: "join_room", code, nickname });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const fields = new FormData(event.currentTarget);
    if (joinMode) {
      const code = roomCodeSchema.safeParse(
        invite ?? String(fields.get("code")).trim().toUpperCase(),
      );
      if (!code.success) {
        setError("Enter a valid five-character room code.");
        return;
      }
      join(code.data);
      return;
    }

    const nickname = getNickname();
    if (!nickname) return;
    const name = roomNameSchema.safeParse(fields.get("name"));
    if (!name.success) {
      setError("Enter a room name of 1–40 characters.");
      return;
    }
    setError("");
    act({
      type: "create_room",
      game: "blackjack",
      nickname,
      name: name.data,
      visibility: fields.get("visibility") === "private" ? "private" : "public",
      hands: blackjackHandsSchema.parse(Number(fields.get("hands"))),
    });
  }

  return (
    <div className="hero-copy">
      {invite ? (
        <>
          <a className="back-link" href={roomLink().href}>
            ‹ Browse rooms
          </a>
          <h1>Join blackjack</h1>
          <p>
            Room code <strong className="room-code">{invite}</strong>
          </p>
        </>
      ) : (
        <>
          <h1>Blackjack</h1>
          <p>Create a room with friends or take a seat in a public room.</p>
          <fieldset className="entry-modes" aria-label="Room options">
            <button
              type="button"
              aria-pressed={mode === "create"}
              onClick={() => {
                setMode("create");
                setError("");
              }}
            >
              Create room
            </button>
            <button
              type="button"
              aria-pressed={mode === "join"}
              onClick={() => {
                setMode("join");
                setError("");
              }}
            >
              Join by code
            </button>
          </fieldset>
        </>
      )}
      <form className="room-form" onSubmit={submit}>
        <label>
          Your nickname
          <input
            name="nickname"
            ref={nicknameInput}
            autoComplete="nickname"
            required
            maxLength={24}
          />
        </label>
        {joinMode ? (
          !invite && (
            <label>
              Room code
              <input
                name="code"
                className="code-input"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                required
              />
            </label>
          )
        ) : (
          <>
            <label>
              Room name
              <input name="name" required maxLength={40} />
            </label>
            <div className="room-fields">
              <label>
                Visibility
                <select name="visibility" defaultValue="public">
                  <option value="public">Public</option>
                  <option value="private">Private</option>
                </select>
              </label>
              <label>
                Hands
                <select name="hands" defaultValue="10">
                  {blackjackHandCounts.map((hands) => (
                    <option key={hands}>{hands}</option>
                  ))}
                </select>
              </label>
            </div>
          </>
        )}
        {(error || notice) && (
          <p className="room-error" role="alert">
            {error || notice}
          </p>
        )}
        <button
          className="room-button primary"
          type="submit"
          disabled={disabled}
        >
          {joinMode ? "Join room" : "Create blackjack room"}
        </button>
      </form>
      {!invite && (
        <PublicRooms
          rooms={rooms}
          error={browserError}
          disabled={disabled}
          join={join}
        />
      )}
    </div>
  );
}

function PublicRooms({
  rooms,
  error,
  disabled,
  join,
}: {
  rooms?: RoomListing[];
  error: string;
  disabled: boolean;
  join: (code: string) => void;
}) {
  return (
    <section className="public-rooms" aria-labelledby="public-rooms-heading">
      <h2 id="public-rooms-heading">Public rooms</h2>
      {error ? (
        <p>{error}</p>
      ) : rooms?.length ? (
        <ul className="public-list">
          {rooms.map((room) => (
            <li key={room.code}>
              <div>
                <strong>{room.name}</strong>
                <span className="listing-details">
                  Blackjack · <span className="capitalize">{room.status}</span>{" "}
                  · {room.seatsTaken}/{room.seatCount} seats
                </span>
              </div>
              {room.seatsTaken === room.seatCount ? (
                <span className="listing-details">Full</span>
              ) : (
                <button
                  className="room-button compact"
                  type="button"
                  disabled={disabled}
                  onClick={() => join(room.code)}
                  aria-label={`Join ${room.name}`}
                >
                  Join
                </button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p>{rooms ? "No public rooms yet." : "Loading public rooms…"}</p>
      )}
    </section>
  );
}

export function RoomView({
  room,
  playerId,
  leave,
  disabled,
  notice,
}: {
  room: RoomSnapshot;
  playerId: string;
  leave: () => void;
  disabled: boolean;
  notice: string;
}) {
  const [shareNotice, setShareNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const linkInput = useRef<HTMLInputElement>(null);
  const link = roomLink(room.code).href;

  useEffect(() => heading.current?.focus(), []);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setShareNotice("Link copied.");
    } catch {
      linkInput.current?.focus();
      linkInput.current?.select();
      setShareNotice("Link selected. Copy it to share.");
    }
  }

  return (
    <div className="room-view">
      <p className="room-game">Blackjack</p>
      <h1 ref={heading} tabIndex={-1}>
        {room.name}
      </h1>
      <p className="room-details">
        <span className="capitalize">
          {room.visibility} · {room.status}
        </span>{" "}
        · {room.hands} hands
      </p>
      <section className="share-room" aria-labelledby="share-heading">
        <div className="share-heading">
          <h2 id="share-heading">Share room</h2>
          <span className="share-code">
            Code <code className="room-code">{room.code}</code>
          </span>
        </div>
        <div className="share-link">
          <input
            ref={linkInput}
            aria-label="Invite link"
            value={link}
            readOnly
          />
          <button
            className="room-button compact"
            type="button"
            onClick={() => void copyLink()}
          >
            Copy link
          </button>
        </div>
        <p className="share-feedback" aria-live="polite">
          {shareNotice}
        </p>
      </section>
      <section className="room-seats" aria-labelledby="seats-heading">
        <h2 id="seats-heading">
          Players{" "}
          <span>
            {room.players.length}/{blackjackSeatCount}
          </span>
        </h2>
        <ul className="seat-list">
          {room.players.map((player) => (
            <li key={player.id}>
              <span className="seat-name">
                {player.nickname}
                {player.id === playerId && (
                  <span className="seat-you"> (you)</span>
                )}
              </span>
              <span className="seat-labels">
                {!player.connected && (
                  <span className="seat-away">Reconnecting…</span>
                )}
                {player.id === room.hostId && (
                  <span className="host-label">Host</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      </section>
      {notice && (
        <p className="room-error" role="alert">
          {notice}
        </p>
      )}
      <button
        className="room-button"
        type="button"
        disabled={disabled}
        onClick={leave}
      >
        Leave room
      </button>
    </div>
  );
}
