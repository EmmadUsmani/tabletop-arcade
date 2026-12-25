import {
  type AirHockeyDifficulty,
  blackjackHandCounts,
  blackjackSeatCount,
  type Emote,
  emoteSchema,
  poolSeatCount,
  type RoomSnapshot,
  roomGameLabels,
} from "@tabletop-arcade/shared";
import { useEffect, useState } from "react";
import { type SoundPreferences, sound } from "../sound";
import { type RoomAction, roomLink } from "../useRooms";
import { DebugTools } from "./Debug";
import { Button, Choice, Icon, Panel, Pin } from "./kit";

const emoteIcons: Record<Emote, string> = {
  wave: "hand",
  cheer: "star",
  groan: "sweat",
  ponder: "dots",
};
const helps: Record<RoomSnapshot["game"], [string, string][]> = {
  blackjack: [
    [
      "Bet",
      "Click the loose chips on the rail, then deal. Click the circle to take them back.",
    ],
    [
      "Play",
      "H hit, S stand, D double, P split. You can also click your cards to hit.",
    ],
    ["Win", "Most chips after the last hand. Chips can go below zero."],
  ],
  pool: [
    ["Aim", "Point at the cloth. The cue swings round to it."],
    ["Shoot", "Hold the button, pull the mouse back along the cue, let go."],
    [
      "Get down",
      "Space, V or the wheel leans in behind the cue for fine aim. Arrow keys nudge it.",
    ],
    ["Spin", "Click the big cue ball, or W A S D."],
    ["Keyboard", "Up and Down set the power, Enter shoots."],
  ],
  air_hockey: [
    ["Move", "Your mallet follows the mouse, or the arrow keys."],
    ["Smash", "Click or press Space for a short lunge."],
    ["Win", "First to seven goals."],
  ],
};

function SoundPanel() {
  const [preferences, setPreferences] = useState<SoundPreferences>(
    sound.preferences,
  );
  const update = (next: SoundPreferences) => {
    setPreferences(next);
    sound.configure(next);
    if (!next.muted) sound.unlock();
  };
  return (
    <Panel className="drop" aria-label="Sound settings">
      <Button
        className="small"
        aria-pressed={preferences.muted}
        onClick={() => update({ ...preferences, muted: !preferences.muted })}
      >
        {preferences.muted ? "Unmute" : "Mute"}
      </Button>
      <label className="field">
        <span>Volume</span>
        <input
          type="range"
          aria-label="Volume"
          min="0"
          max="100"
          value={preferences.volume}
          onChange={(event) =>
            update({ muted: false, volume: event.currentTarget.valueAsNumber })
          }
        />
      </label>
    </Panel>
  );
}

export function Toolbar({
  room,
  act,
  emote,
  disabled,
}: {
  room: RoomSnapshot;
  act: (intent: RoomAction) => void;
  emote: (emote: Emote) => void;
  disabled: boolean;
}) {
  const [open, setOpen] = useState<"sound" | "help" | "debug" | "leave" | null>(
    null,
  );
  const toggle = (name: typeof open) => setOpen(open === name ? null : name);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
      if (
        event.target instanceof HTMLInputElement ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey
      )
        return;
      const index = ["1", "2", "3", "4"].indexOf(event.key);
      const choice = emoteSchema.options[index];
      if (choice && !event.repeat) emote(choice);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [emote]);
  return (
    <>
      <nav className="toolbar" aria-label="Room">
        {room.debugAutoplay !== undefined && (
          <Button
            className="small"
            aria-expanded={open === "debug"}
            onClick={() => toggle("debug")}
          >
            Debug
          </Button>
        )}
        <Button
          className="small"
          aria-expanded={open === "help"}
          onClick={() => toggle("help")}
        >
          How to
        </Button>
        <Button
          className="small"
          aria-expanded={open === "sound"}
          onClick={() => toggle("sound")}
        >
          Sound
        </Button>
        <Button
          className="small"
          aria-expanded={open === "leave"}
          onClick={() => toggle("leave")}
        >
          Get off
        </Button>
        {open === "sound" && <SoundPanel />}
        {open === "help" && (
          <Panel className="drop help" aria-label="How to play">
            <dl>
              {helps[room.game].map(([term, text]) => (
                <div key={term}>
                  <dt>{term}</dt>
                  <dd>{text}</dd>
                </div>
              ))}
            </dl>
          </Panel>
        )}
        {open === "leave" && (
          <Panel className="drop" aria-label="Leave the room">
            <p>
              {room.status === "playing"
                ? "Leave in the middle of the game?"
                : "Back to the platform?"}
            </p>
            <Button
              kind="go"
              className="small"
              disabled={disabled}
              onClick={() => act({ type: "leave_room" })}
            >
              Leave room
            </Button>
          </Panel>
        )}
        {open === "debug" && (
          <Panel className="drop" aria-label="Debug tools">
            <DebugTools room={room} act={act} disabled={disabled} />
          </Panel>
        )}
      </nav>
      {!room.solo && (
        <fieldset className="emotes" aria-label="Reactions">
          {emoteSchema.options.map((option, index) => (
            <button
              key={option}
              type="button"
              className="emote"
              aria-label={option}
              title={`${option} (${index + 1})`}
              onClick={() => emote(option)}
            >
              <Icon name={emoteIcons[option]} />
            </button>
          ))}
        </fieldset>
      )}
    </>
  );
}

const capacity = {
  blackjack: blackjackSeatCount,
  pool: poolSeatCount.max,
  air_hockey: 2,
} as const;

/** The train stands at the platform while the carriage fills up. */
export function Boarding({
  room,
  playerId,
  act,
  disabled,
  notice,
}: {
  room: RoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
  notice: string;
}) {
  const [copied, setCopied] = useState(false);
  const host = room.hostId === playerId;
  const hostName = room.players.find(({ id }) => id === room.hostId)?.nickname;
  const full = room.players.length >= capacity[room.game];
  const waitingFor = room.players.filter(
    (player) => player.kind === "human" && !player.connected,
  );
  const ready =
    room.players.length >= (room.game === "blackjack" ? 1 : 2) &&
    waitingFor.length === 0;
  const common = { name: room.name, visibility: room.visibility };
  return (
    <>
      {room.players
        .filter(({ id }) => id !== playerId)
        .map((player) => (
          <Pin key={player.id} name={`seat:${player.id}`} className="plate-pin">
            <div className="plate">
              <strong>{player.nickname}</strong>
              {player.kind === "cpu" && host && (
                <button
                  type="button"
                  className="nudge"
                  aria-label={`Remove ${player.nickname}`}
                  disabled={disabled}
                  onClick={() =>
                    act({ type: "remove_cpu", playerId: player.id })
                  }
                >
                  ×
                </button>
              )}
              {player.kind === "human" && !player.connected && (
                <span>away</span>
              )}
            </div>
          </Pin>
        ))}
      <aside className="stub" aria-label="Your ticket">
        <span className="ticket-line">{roomGameLabels[room.game]}</span>
        <span className="stub-label">Ticket no.</span>
        <strong className="stub-code" data-testid="room-code">
          {room.code}
        </strong>
        <Button
          kind="warm"
          className="small"
          onClick={() => {
            void navigator.clipboard
              ?.writeText(roomLink(room.code).href)
              .catch(() => {});
            setCopied(true);
            window.setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
        {host ? (
          <div className="stub-settings">
            {room.game === "blackjack" && (
              <Choice
                legend="Hands"
                name="hands"
                options={blackjackHandCounts}
                value={room.hands as (typeof blackjackHandCounts)[number]}
                onChange={(hands) =>
                  act({
                    type: "update_room_settings",
                    ...common,
                    hands,
                    autoStand: room.autoStand,
                  })
                }
              />
            )}
            {room.game === "pool" && (
              <Choice
                legend="Aim guide"
                name="aim"
                options={["on", "off"]}
                value={room.aimGuide ? "on" : "off"}
                onChange={(value) =>
                  act({
                    type: "update_pool_room_settings",
                    ...common,
                    aimGuide: value === "on",
                  })
                }
              />
            )}
            {room.game === "air_hockey" && (
              <Choice<AirHockeyDifficulty>
                legend="CPU skill"
                name="skill"
                options={["easy", "medium", "hard"]}
                value={room.difficulty}
                onChange={(difficulty) =>
                  act({
                    type: "update_air_hockey_room_settings",
                    ...common,
                    difficulty,
                  })
                }
              />
            )}
            <Choice
              legend="Open to"
              name="visibility"
              options={["friends", "anyone"]}
              value={room.visibility === "public" ? "anyone" : "friends"}
              onChange={(value) => {
                const next = {
                  name: room.name,
                  visibility:
                    value === "anyone"
                      ? ("public" as const)
                      : ("private" as const),
                };
                if (room.game === "blackjack")
                  act({
                    type: "update_room_settings",
                    ...next,
                    hands: room.hands,
                    autoStand: room.autoStand,
                  });
                else if (room.game === "pool")
                  act({ type: "update_pool_room_settings", ...next });
                else act({ type: "update_air_hockey_room_settings", ...next });
              }}
            />
          </div>
        ) : (
          <p className="stub-note">
            {room.game === "blackjack"
              ? `${room.hands} hands`
              : room.game === "pool"
                ? room.aimGuide
                  ? "Aim guide on"
                  : "Aim guide off"
                : "First to seven"}
          </p>
        )}
      </aside>
      <section className="bar" aria-label="Boarding">
        {host ? (
          <>
            <p className="caption">
              {waitingFor.length
                ? "Waiting for someone to reconnect"
                : ready
                  ? room.players.length === 1
                    ? "Just you and the dealer"
                    : `${room.players.length} aboard`
                  : "Send the link, or add a CPU"}
            </p>
            <div className="bar-actions">
              {!full && (
                <Button
                  disabled={disabled}
                  onClick={() => act({ type: "add_cpu" })}
                >
                  + Add a CPU
                </Button>
              )}
              <Button
                kind="go"
                disabled={disabled || !ready}
                onClick={() =>
                  act({
                    type:
                      room.game === "blackjack"
                        ? "start_blackjack"
                        : room.game === "pool"
                          ? "start_pool"
                          : "start_air_hockey",
                  })
                }
              >
                Depart
              </Button>
            </div>
          </>
        ) : (
          <p className="caption">
            Waiting for {hostName ?? "the host"} to depart
          </p>
        )}
        {notice && (
          <p className="ticket-error" role="alert">
            {notice}
          </p>
        )}
      </section>
    </>
  );
}

/** The last stop: who won, and whether to ride again. */
export function Terminus({
  room,
  playerId,
  act,
  disabled,
  title,
  rows,
}: {
  room: RoomSnapshot;
  playerId: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
  title: string;
  rows: { id: string; name: string; score: string; place: number }[];
}) {
  const host = room.hostId === playerId;
  return (
    <section className="terminus" aria-label="Final standings">
      <span className="ticket-line">Last stop</span>
      <h2>{title}</h2>
      <ol>
        {rows.map((row, index) => {
          const player = room.players.find(({ id }) => id === row.id);
          return (
            <li
              key={row.id}
              data-you={row.id === playerId}
              style={{ animationDelay: `${index * 130 + 250}ms` }}
            >
              <span className="place">{row.place}</span>
              <Icon
                name={
                  player
                    ? `${player.look}${row.place === 1 ? "-happy" : ""}`
                    : "badger"
                }
                size={26}
              />
              <strong>
                {row.id === playerId ? `${row.name} (you)` : row.name}
              </strong>
              <span className="score">{row.score}</span>
            </li>
          );
        })}
      </ol>
      <footer>
        <Button
          kind="quiet"
          disabled={disabled}
          onClick={() => act({ type: "leave_room" })}
        >
          Get off
        </Button>
        {host ? (
          <Button
            kind="go"
            disabled={disabled}
            onClick={() => act({ type: "play_again" })}
          >
            Ride again
          </Button>
        ) : (
          <p className="caption">The host can start another ride</p>
        )}
      </footer>
    </section>
  );
}
