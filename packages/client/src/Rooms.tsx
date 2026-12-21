import {
  blackjackHandCounts,
  blackjackSeatCount,
  blackjackTurnMs,
  cpuPersonalityLabels,
  debugPath,
  nicknameSchema,
  type RoomListing,
  type RoomSettings,
  type RoomSnapshot,
  roomCodeSchema,
  roomSettingsSchema,
  type ServerMessage,
} from "@tabletop-arcade/shared";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { BlackjackDebugControls, BlackjackHud } from "./BlackjackHud";
import { SoundSettings } from "./SoundSettings";
import type { RoomIntent } from "./transport";
import type { BlackjackControls } from "./useBlackjackControls";
import { type RoomAction, roomLink } from "./useRooms";

function readRoomSettings(form: HTMLFormElement) {
  const fields = new FormData(form);
  return roomSettingsSchema.safeParse({
    name: fields.get("name"),
    visibility: fields.get("visibility"),
    hands: Number(fields.get("hands")),
    autoStand: fields.has("autoStand"),
  });
}

export function AutoStandField({ defaultChecked = false }) {
  return (
    <label className="auto-stand-field">
      <input type="checkbox" name="autoStand" defaultChecked={defaultChecked} />
      Auto-stand after {blackjackTurnMs / 1_000} seconds
    </label>
  );
}

function RoomSettingFields({
  settings = { name: "", visibility: "public", hands: 10, autoStand: false },
}: {
  settings?: RoomSettings;
}) {
  return (
    <>
      <label>
        Room name
        <input
          name="name"
          required
          maxLength={40}
          defaultValue={settings.name}
        />
      </label>
      <div className="room-fields">
        <label>
          Visibility
          <select name="visibility" defaultValue={settings.visibility}>
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </label>
        <label>
          Hands
          <select name="hands" defaultValue={settings.hands}>
            {blackjackHandCounts.map((hands) => (
              <option key={hands}>{hands}</option>
            ))}
          </select>
        </label>
      </div>
      <AutoStandField defaultChecked={settings.autoStand} />
    </>
  );
}

interface EntryProps {
  act: (
    intent: Extract<RoomIntent, { type: "create_room" | "join_room" }>,
  ) => void;
  debug: boolean;
  invite?: string;
  disabled: boolean;
  notice: string;
  rooms?: RoomListing[];
  browserError: string;
}

export function RoomEntry({
  act,
  debug,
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
    if (joinMode) {
      const fields = new FormData(event.currentTarget);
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
    const settings = readRoomSettings(event.currentTarget);
    if (!settings.success) {
      setError("Enter a room name of 1–40 characters.");
      return;
    }
    setError("");
    act({
      type: "create_room",
      game: "blackjack",
      nickname,
      ...settings.data,
    });
  }

  return (
    <div className="hero-copy">
      {invite ? (
        <>
          <a className="back-link" href={roomLink().href}>
            {debug ? "‹ Debug games" : "‹ Browse rooms"}
          </a>
          <h1>{debug ? "Join blackjack debug room" : "Join blackjack"}</h1>
          <p>
            Room code <strong className="room-code">{invite}</strong>
          </p>
        </>
      ) : (
        <>
          <h1>Blackjack</h1>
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
          <RoomSettingFields />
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
        <>
          <PublicRooms
            rooms={rooms}
            error={browserError}
            disabled={disabled}
            join={join}
          />
          <a className="back-link debug-link" href={debugPath}>
            Debug games
          </a>
        </>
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
              {room.status !== "waiting" ? null : room.seatsTaken ===
                room.seatCount ? (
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

function RoomSettingsForm({
  settings,
  disabled,
  save,
}: {
  settings: RoomSettings;
  disabled: boolean;
  save: (settings: RoomSettings) => Promise<ServerMessage | undefined>;
}) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setSaved(false);
    const next = readRoomSettings(event.currentTarget);
    if (!next.success) {
      setError("Enter a room name of 1–40 characters.");
      return;
    }
    setError("");
    const reply = await save(next.data);
    setSaved(reply?.type === "room_updated");
  }

  return (
    <details className="room-settings">
      <summary>Room settings</summary>
      <form
        className="room-form"
        onSubmit={submit}
        onChange={() => setSaved(false)}
      >
        <fieldset disabled={disabled}>
          <RoomSettingFields settings={settings} />
          {error && (
            <p className="room-error" role="alert">
              {error}
            </p>
          )}
          <div className="settings-actions">
            <button className="room-button primary" type="submit">
              Save settings
            </button>
            <p className="share-feedback" aria-live="polite">
              {saved && "Settings saved."}
            </p>
          </div>
        </fieldset>
      </form>
    </details>
  );
}

function ShareRoom({ code }: { code: string }) {
  const [shareNotice, setShareNotice] = useState("");
  const linkInput = useRef<HTMLInputElement>(null);
  const link = roomLink(code).href;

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
    <section className="share-room" aria-labelledby="share-heading">
      <div className="share-heading">
        <h2 id="share-heading">Share room</h2>
        <span className="share-code">
          Code <code className="room-code">{code}</code>
        </span>
      </div>
      <div className="share-link">
        <input ref={linkInput} aria-label="Invite link" value={link} readOnly />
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
  );
}

export function RoomView({
  room,
  playerId,
  act,
  blackjackControls,
  disabled,
  notice,
  connectionStatus,
}: {
  room: RoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => Promise<ServerMessage | undefined>;
  blackjackControls: BlackjackControls;
  disabled: boolean;
  notice: string;
  connectionStatus: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  const canManage = room.hostId === playerId && room.status === "waiting";
  const debugRoom = room.debugAutoplay !== undefined;
  const debugHost = debugRoom && room.hostId === playerId;
  const startBlock = room.players.some(
    (player) => player.kind === "human" && !player.connected,
  )
    ? "Wait for players to reconnect before starting."
    : "";

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <div className="room-view">
      <div className="room-top">
        <div className="room-identity">
          <h1 ref={heading} tabIndex={-1}>
            {room.name}
          </h1>
          <p className="room-details">
            Blackjack ·{" "}
            <span className="capitalize">
              {room.visibility} · {room.status}
            </span>{" "}
            · {room.hands} hands
          </p>
        </div>
        <div className="room-tools">
          {connectionStatus}
          <SoundSettings />
          <button
            className="room-button compact"
            type="button"
            disabled={disabled}
            onClick={() => void act({ type: "leave_room" })}
          >
            Leave room
          </button>
          {debugRoom && (
            <button
              className="room-button compact"
              type="button"
              popoverTarget="debug-tools"
            >
              {debugHost ? "Debug tools" : "Share room"}
            </button>
          )}
        </div>
      </div>
      {debugRoom && (
        <section
          className="room-popover"
          id="debug-tools"
          popover="auto"
          aria-label={debugHost ? "Debug tools" : "Debug room invite"}
        >
          {debugHost && (
            <BlackjackDebugControls room={room} act={act} disabled={disabled} />
          )}
          <ShareRoom key={room.code} code={room.code} />
        </section>
      )}
      {notice && (
        <p className="room-error room-notice" role="alert">
          {notice}
        </p>
      )}
      {room.blackjack ? (
        <BlackjackHud
          room={room}
          playerId={playerId}
          act={act}
          controls={blackjackControls}
          disabled={disabled}
        />
      ) : (
        <section className="waiting-panel" aria-label="Waiting room">
          <section
            className="waiting-content"
            aria-label="Room setup"
            // biome-ignore lint/a11y/noNoninteractiveTabindex: Keyboard players need to scroll through room setup.
            tabIndex={0}
          >
            <ShareRoom key={room.code} code={room.code} />
            {canManage && (
              <RoomSettingsForm
                settings={room}
                disabled={disabled}
                save={(settings) =>
                  act({ type: "update_room_settings", ...settings })
                }
              />
            )}
            <section className="room-seats" aria-labelledby="seats-heading">
              <div className="seats-heading">
                <h2 id="seats-heading">
                  Players{" "}
                  <span>
                    {room.players.length}/{blackjackSeatCount}
                  </span>
                </h2>
                {canManage && (
                  <button
                    className="room-button compact"
                    type="button"
                    disabled={
                      disabled || room.players.length >= blackjackSeatCount
                    }
                    onClick={() => void act({ type: "add_cpu" })}
                  >
                    Add CPU
                  </button>
                )}
              </div>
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
                      {player.kind === "cpu" && (
                        <span className="seat-personality">
                          {cpuPersonalityLabels[player.personality]}
                        </span>
                      )}
                      {player.kind === "cpu" && canManage && (
                        <button
                          className="room-button remove-cpu"
                          type="button"
                          disabled={disabled}
                          aria-label={`Remove ${player.nickname}`}
                          onClick={() =>
                            void act({
                              type: "remove_cpu",
                              playerId: player.id,
                            })
                          }
                        >
                          Remove
                        </button>
                      )}
                      {player.kind === "human" && !player.connected && (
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
          </section>
          {canManage && (
            <div className="start-blackjack">
              <button
                className="room-button primary"
                type="button"
                disabled={disabled || !!startBlock}
                aria-describedby={startBlock ? "start-block" : undefined}
                onClick={() => void act({ type: "start_blackjack" })}
              >
                Start game
              </button>
              {startBlock && <p id="start-block">{startBlock}</p>}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
