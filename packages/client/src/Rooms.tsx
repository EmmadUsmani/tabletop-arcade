import {
  airHockeySeatCount,
  airHockeyWinningScore,
  blackjackHandCounts,
  blackjackSeatCount,
  blackjackTurnMs,
  cpuPersonalityLabels,
  nicknameSchema,
  poolSeatCount,
  type RoomGame,
  type RoomListing,
  type RoomSnapshot,
  roomCodeSchema,
  roomGameLabels,
  roomGameSchema,
  roomSettingsSchema,
  type ServerMessage,
  tableRoomSettingsSchema,
} from "@tabletop-arcade/shared";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { BlackjackHud } from "./BlackjackHud";
import { BlackjackScoreboard } from "./BlackjackScoreboard";
import { DebugControls } from "./DebugControls";
import { quickPlay } from "./quickPlay";
import { SoundSettings } from "./SoundSettings";
import type { RoomIntent } from "./transport";
import type { BlackjackControls } from "./useBlackjackControls";
import { type RoomAction, roomLink } from "./useRooms";

function readRoomSettings(form: HTMLFormElement, game: RoomGame) {
  const fields = new FormData(form);
  const common = {
    name: fields.get("name"),
    visibility: fields.get("visibility"),
  };
  if (game !== "blackjack") {
    const result = tableRoomSettingsSchema.safeParse(common);
    return result.success ? { game, ...result.data } : undefined;
  }
  const result = roomSettingsSchema.safeParse({
    ...common,
    hands: Number(fields.get("hands")),
    autoStand: fields.has("autoStand"),
  });
  return result.success ? { game, ...result.data } : undefined;
}

export function AutoStandField({ defaultChecked = false }) {
  return (
    <label className="auto-stand-field">
      <input type="checkbox" name="autoStand" defaultChecked={defaultChecked} />
      Auto-stand after {blackjackTurnMs / 1_000} seconds
    </label>
  );
}

export function BlackjackHandsField({ defaultValue = 10 }) {
  return (
    <label>
      Hands
      <select name="hands" defaultValue={defaultValue}>
        {blackjackHandCounts.map((hands) => (
          <option key={hands}>{hands}</option>
        ))}
      </select>
    </label>
  );
}

export function RoomGameField({
  game,
  onChange,
}: {
  game: RoomGame;
  onChange: (game: RoomGame) => void;
}) {
  return (
    <label>
      Game
      <select
        value={game}
        onChange={(event) =>
          onChange(roomGameSchema.parse(event.currentTarget.value))
        }
      >
        {roomGameSchema.options.map((option) => (
          <option value={option} key={option}>
            {roomGameLabels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}

export function MenuBack({ onClick }: { onClick: () => void }) {
  return (
    <button className="back-link menu-back" type="button" onClick={onClick}>
      ‹ Lantern Pier
    </button>
  );
}

function RoomSettingFields({
  game,
  settings,
}: {
  game: RoomGame;
  settings?: RoomSnapshot;
}) {
  const blackjack = settings?.game === "blackjack" ? settings : undefined;
  return (
    <>
      <label>
        Room name
        <input
          name="name"
          required
          maxLength={40}
          defaultValue={settings?.name}
        />
      </label>
      <div className="room-fields">
        <label>
          Visibility
          <select
            name="visibility"
            defaultValue={settings?.visibility ?? "public"}
          >
            <option value="public">Public</option>
            <option value="private">Private</option>
          </select>
        </label>
        {game === "blackjack" && (
          <BlackjackHandsField defaultValue={blackjack?.hands} />
        )}
      </div>
      {game === "blackjack" && (
        <AutoStandField defaultChecked={blackjack?.autoStand} />
      )}
    </>
  );
}

interface EntryProps {
  initialJoin?: boolean;
  act: (
    intent: Extract<RoomIntent, { type: "create_room" | "join_room" }>,
  ) => void;
  debug: boolean;
  invite?: string;
  disabled: boolean;
  notice: string;
  rooms?: RoomListing[];
  browserError: string;
  game: RoomGame;
  onGameChange: (game: RoomGame) => void;
  onBack: () => void;
}

export function RoomEntry({
  initialJoin,
  act,
  debug,
  invite,
  disabled,
  notice,
  rooms,
  browserError,
  game,
  onGameChange,
  onBack,
}: EntryProps) {
  const [mode, setMode] = useState<"create" | "join">(
    initialJoin ? "join" : "create",
  );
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
    const settings = readRoomSettings(event.currentTarget, game);
    if (!settings) {
      setError("Enter a room name of 1–40 characters.");
      return;
    }
    setError("");
    act({ type: "create_room", nickname, ...settings });
  }

  const nicknameField = (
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
  );

  return (
    <div className="menu-panel">
      {invite ? (
        <>
          <a className="back-link" href={roomLink().href}>
            {debug ? "‹ Debug games" : "‹ Arcade home"}
          </a>
          <h1>{debug ? "Join debug room" : "Join room"}</h1>
          <p>
            Room code <strong className="room-code">{invite}</strong>
          </p>
        </>
      ) : (
        <>
          <MenuBack onClick={onBack} />
          <h1>{joinMode ? "Join room" : roomGameLabels[game]}</h1>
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
        {joinMode ? (
          nicknameField
        ) : (
          <div className="room-fields">
            {nicknameField}
            <RoomGameField game={game} onChange={onGameChange} />
          </div>
        )}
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
          <RoomSettingFields game={game} />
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
          {joinMode
            ? "Join room"
            : `Create ${roomGameLabels[game].toLowerCase()} room`}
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
                  {roomGameLabels[room.game]} ·{" "}
                  <span className="capitalize">{room.status}</span> ·{" "}
                  {room.seatsTaken}/{room.seatCount} seats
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
  act,
}: {
  settings: RoomSnapshot;
  disabled: boolean;
  act: (intent: RoomAction) => Promise<ServerMessage | undefined>;
}) {
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    setSaved(false);
    const next = readRoomSettings(event.currentTarget, settings.game);
    if (!next) {
      setError("Enter a room name of 1–40 characters.");
      return;
    }
    setError("");
    const { game, ...fields } = next;
    const reply =
      game === "blackjack"
        ? await act({
            type: "update_room_settings",
            name: next.name,
            visibility: next.visibility,
            hands: next.hands,
            autoStand: next.autoStand,
          })
        : await act({
            type:
              game === "pool"
                ? "update_pool_room_settings"
                : "update_air_hockey_room_settings",
            name: fields.name,
            visibility: fields.visibility,
          });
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
          <RoomSettingFields game={settings.game} settings={settings} />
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

export interface RoomViewProps {
  room: RoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => Promise<ServerMessage | undefined>;
  blackjackControls: BlackjackControls;
  gameTools?: ReactNode;
  gameControls?: ReactNode;
  gameScoreboard?: ReactNode;
  disabled: boolean;
  notice: string;
  connectionStatus: ReactNode;
}

export function RoomView({
  room,
  playerId,
  act,
  blackjackControls,
  gameTools,
  gameControls,
  gameScoreboard,
  disabled,
  notice,
  connectionStatus,
}: RoomViewProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const canManage = room.hostId === playerId && room.status === "waiting";
  const seatCount =
    room.game === "pool"
      ? poolSeatCount.max
      : room.game === "air_hockey"
        ? airHockeySeatCount
        : blackjackSeatCount;
  const debugRoom = room.debugAutoplay !== undefined;
  const debugHost = debugRoom && room.hostId === playerId;
  const waitingForPoolPlayer =
    room.game === "pool" && room.players.length < poolSeatCount.min;
  const waitingForAirHockeyPlayer =
    room.game === "air_hockey" && room.players.length < airHockeySeatCount;
  const waitingForReconnect = room.players.some(
    (player) => player.kind === "human" && !player.connected,
  );
  const startBlock = waitingForReconnect
    ? "Wait for players to reconnect before starting."
    : waitingForPoolPlayer || waitingForAirHockeyPlayer
      ? "Add a CPU or invite a player to start."
      : "";
  const poolMode =
    room.game === "pool"
      ? (room.pool?.state.mode ??
        (room.players.length > poolSeatCount.min ? "9-ball" : "8-ball"))
      : null;
  const scoreboard =
    room.game === "blackjack" && room.blackjack ? (
      <BlackjackScoreboard game={room.blackjack} playerId={playerId} />
    ) : (
      gameScoreboard
    );

  useEffect(() => heading.current?.focus({ preventScroll: true }), []);

  return (
    <div className="room-view">
      <div className="room-top">
        <div className="room-identity">
          <h1 ref={heading} tabIndex={-1}>
            {room.name}
          </h1>
          <p className="room-details">
            {room.solo ? (
              "Single player"
            ) : (
              <>
                {roomGameLabels[room.game]} ·{" "}
                <span className="capitalize">
                  {room.visibility} · {room.status}
                </span>
              </>
            )}{" "}
            ·{" "}
            {room.game === "pool" ? (
              <span className="pool-mode">{poolMode}</span>
            ) : room.game === "air_hockey" ? (
              `First to ${airHockeyWinningScore}`
            ) : (
              `${room.hands} hands`
            )}
          </p>
        </div>
        <div className="room-tools">
          {connectionStatus}
          {room.solo && (
            <>
              <button
                className="room-button compact"
                type="button"
                popoverTarget="walk"
              >
                Next shop
              </button>
              <section
                className="room-popover"
                id="walk"
                popover="auto"
                aria-label="Switch games"
              >
                <h2>Lantern Pier</h2>
                <p>Leave this game and start a fresh solo game.</p>
                {roomGameSchema.options.map((game) => (
                  <button
                    className="room-button"
                    type="button"
                    key={game}
                    disabled={disabled}
                    onClick={async () => {
                      const nickname =
                        room.players.find((player) => player.id === playerId)
                          ?.nickname ?? "Me";
                      if (
                        (await act({ type: "leave_room" }))?.type ===
                        "room_left"
                      )
                        await act(quickPlay(game, nickname));
                    }}
                  >
                    {game === room.game ? "Restart" : roomGameLabels[game]}
                  </button>
                ))}
              </section>
            </>
          )}
          {room.game === "blackjack" && <SoundSettings />}
          {gameTools}
          <button
            className="room-button compact"
            type="button"
            disabled={disabled}
            onClick={() => void act({ type: "leave_room" })}
          >
            {room.solo ? "Exit game" : "Leave room"}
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
            <DebugControls room={room} act={act} disabled={disabled} />
          )}
          <ShareRoom key={room.code} code={room.code} />
        </section>
      )}
      {(notice || scoreboard) && (
        <div className="room-status-bar">
          {notice && (
            <p className="room-error room-notice" role="alert">
              {notice}
            </p>
          )}
          {scoreboard}
        </div>
      )}
      {room.game === "blackjack" && room.blackjack ? (
        <BlackjackHud
          room={room}
          playerId={playerId}
          act={act}
          controls={blackjackControls}
          disabled={disabled}
        />
      ) : gameControls ? (
        gameControls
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
              <RoomSettingsForm settings={room} disabled={disabled} act={act} />
            )}
            <section className="room-seats" aria-labelledby="seats-heading">
              <div className="seats-heading">
                <h2 id="seats-heading">
                  Players{" "}
                  <span>
                    {room.players.length}/{seatCount}
                  </span>
                </h2>
                {canManage && (
                  <button
                    className="room-button compact"
                    type="button"
                    disabled={disabled || room.players.length >= seatCount}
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
                          {room.game === "blackjack"
                            ? cpuPersonalityLabels[player.personality]
                            : "Medium"}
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
                onClick={() =>
                  void act({
                    type:
                      room.game === "pool"
                        ? "start_pool"
                        : room.game === "air_hockey"
                          ? "start_air_hockey"
                          : "start_blackjack",
                  })
                }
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
