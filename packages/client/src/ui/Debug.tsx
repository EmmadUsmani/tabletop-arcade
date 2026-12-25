import {
  blackjackDebugSetup,
  debugAutoplaySpeedSchema,
  type RoomGame,
  type RoomSnapshot,
} from "@tabletop-arcade/shared";
import { useState } from "react";
import { type RoomAction, roomLink } from "../useRooms";
import { Button } from "./kit";

type LoadScenario = Extract<
  RoomAction,
  { type: `load_debug_${string}_scenario` }
>;
const scenarios: Record<RoomGame, { action: LoadScenario; label: string }[]> = {
  blackjack: [
    {
      action: { type: "load_debug_blackjack_scenario", scenario: "split_hand" },
      label: "Split hand",
    },
    {
      action: {
        type: "load_debug_blackjack_scenario",
        scenario: "dealer_blackjack",
      },
      label: "Dealer blackjack",
    },
    {
      action: { type: "load_debug_blackjack_scenario", scenario: "final_hand" },
      label: "Last hand",
    },
  ],
  pool: [
    {
      action: { type: "load_debug_pool_scenario", scenario: "break" },
      label: "The break",
    },
    {
      action: { type: "load_debug_pool_scenario", scenario: "ball_in_hand" },
      label: "Ball in hand",
    },
    {
      action: { type: "load_debug_pool_scenario", scenario: "one_ball_left" },
      label: "One ball left",
    },
    {
      action: { type: "load_debug_pool_scenario", scenario: "shot_on_8" },
      label: "Shot on the 8",
    },
  ],
  air_hockey: [
    {
      action: { type: "load_debug_air_hockey_scenario", scenario: "six_six" },
      label: "6–6",
    },
    {
      action: { type: "load_debug_air_hockey_scenario", scenario: "face_off" },
      label: "Face-off",
    },
    {
      action: {
        type: "load_debug_air_hockey_scenario",
        scenario: "puck_in_your_half",
      },
      label: "Puck in your half",
    },
  ],
};

export function DebugTools({
  room,
  act,
  disabled,
}: {
  room: RoomSnapshot;
  act: (intent: RoomAction) => void;
  disabled: boolean;
}) {
  const autoplay = room.debugAutoplay === true;
  const options = scenarios[room.game].filter(
    ({ action }) =>
      action.scenario !== "shot_on_8" ||
      (room.game === "pool" && room.pool?.state.mode === "8-ball"),
  );
  return (
    <div className="debug-tools">
      {options.map(({ action, label }) => (
        <Button
          key={action.scenario}
          className="small"
          disabled={disabled}
          onClick={() => act(action)}
        >
          {label}
        </Button>
      ))}
      {room.status === "playing" && (
        <>
          <Button
            className="small"
            aria-pressed={autoplay}
            disabled={disabled}
            onClick={() =>
              act({ type: "set_debug_autoplay", enabled: !autoplay })
            }
          >
            All-CPU auto-play
          </Button>
          <label className="field">
            <span>Speed</span>
            <select
              aria-label="Auto-play speed"
              value={room.debugAutoplaySpeed ?? "normal"}
              disabled={disabled}
              onChange={(event) =>
                act({
                  type: "set_debug_autoplay",
                  enabled: autoplay,
                  speed: debugAutoplaySpeedSchema.parse(
                    event.currentTarget.value,
                  ),
                })
              }
            >
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </label>
        </>
      )}
      <Button
        className="small"
        onClick={() =>
          void navigator.clipboard
            ?.writeText(roomLink(room.code).href)
            .catch(() => {})
        }
      >
        Copy link
      </Button>
    </div>
  );
}

export function DebugDesk({
  act,
  disabled,
  notice,
}: {
  act: (intent: RoomAction) => void;
  disabled: boolean;
  notice: string;
}) {
  const [mode, setMode] = useState<"8-ball" | "9-ball">("8-ball");
  const fastMotion =
    new URLSearchParams(window.location.search).get("table-motion") === "fast";
  return (
    <main className="platform">
      <section className="ticket debug-desk" aria-label="Debug games">
        <header>
          <span className="ticket-line">Works siding</span>
          <strong>Debug games</strong>
        </header>
        <div className="ticket-body">
          <Button
            kind="go"
            disabled={disabled}
            onClick={() =>
              act({
                type: "create_debug_room",
                game: "blackjack",
                fastMotion,
                autoStand: false,
              })
            }
          >
            Play blackjack
          </Button>
          <p>
            {blackjackDebugSetup.hands} hands, {blackjackDebugSetup.cpuCount}{" "}
            CPUs
          </p>
          <Button
            kind="go"
            disabled={disabled}
            onClick={() =>
              act({ type: "create_debug_room", game: "pool", mode, fastMotion })
            }
          >
            Play pool
          </Button>
          <label className="field">
            <span>Pool mode</span>
            <select
              aria-label="Pool mode"
              value={mode}
              onChange={(event) =>
                setMode(
                  event.currentTarget.value === "9-ball" ? "9-ball" : "8-ball",
                )
              }
            >
              <option value="8-ball">8-ball</option>
              <option value="9-ball">9-ball</option>
            </select>
          </label>
          <Button
            kind="go"
            disabled={disabled}
            onClick={() =>
              act({ type: "create_debug_room", game: "air_hockey", fastMotion })
            }
          >
            Play air hockey
          </Button>
          <p>First to 7, one CPU</p>
        </div>
        {notice && (
          <p className="ticket-error" role="alert">
            {notice}
          </p>
        )}
        <footer>
          <a href="/">Back to the platform</a>
        </footer>
      </section>
    </main>
  );
}
