import {
  debugAutoplaySpeedSchema,
  type RoomGame,
  type RoomSnapshot,
} from "@tabletop-arcade/shared";
import type { RoomAction } from "./useRooms";

type ScenarioAction = Extract<
  RoomAction,
  { type: `load_debug_${string}_scenario` }
>;
const scenarios: Record<
  RoomGame,
  readonly { action: ScenarioAction; label: string }[]
> = {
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
      label: "Final hand",
    },
  ],
  pool: [
    {
      action: { type: "load_debug_pool_scenario", scenario: "break" },
      label: "Break",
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

export function DebugControls({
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
    <>
      <form
        className="room-form debug-scenario"
        onSubmit={(event) => {
          event.preventDefault();
          const value = new FormData(event.currentTarget).get("scenario");
          const option = options.find(
            ({ action }) => action.scenario === value,
          );
          if (!disabled && option) act(option.action);
        }}
      >
        <label>
          Scenario
          <select name="scenario" disabled={disabled}>
            {options.map(({ action, label }) => (
              <option key={action.scenario} value={action.scenario}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button
          className="room-button compact"
          type="submit"
          disabled={disabled}
          aria-describedby="scenario-help"
        >
          Load scenario
        </button>
      </form>
      <p id="scenario-help" className="blackjack-message">
        {room.game === "blackjack"
          ? "Loading a scenario resets the game and chips."
          : "Loading a scenario resets play."}
      </p>
      {room.status === "playing" && (
        <div className="room-form debug-scenario">
          <label>
            Auto-play speed
            <select
              value={room.debugAutoplaySpeed ?? "normal"}
              disabled={disabled}
              onChange={(event) => {
                const speed = debugAutoplaySpeedSchema.parse(
                  event.currentTarget.value,
                );
                act({ type: "set_debug_autoplay", enabled: autoplay, speed });
              }}
            >
              <option value="normal">Normal</option>
              <option value="fast">Fast</option>
            </select>
          </label>
          <button
            className={
              autoplay ? "room-button compact primary" : "room-button compact"
            }
            type="button"
            aria-pressed={autoplay}
            disabled={disabled}
            onClick={() =>
              act({ type: "set_debug_autoplay", enabled: !autoplay })
            }
          >
            All-CPU auto-play
          </button>
        </div>
      )}
    </>
  );
}
