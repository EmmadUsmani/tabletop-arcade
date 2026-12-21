import { blackjackDebugSetup } from "@tabletop-arcade/shared";
import { AutoStandField } from "./Rooms";
import type { RoomAction } from "./useRooms";

export function DebugGameList({
  disabled,
  notice,
  act,
}: {
  disabled: boolean;
  notice: string;
  act: (intent: RoomAction) => void;
}) {
  const { hands, cpuCount } = blackjackDebugSetup;
  const fastMotion =
    new URLSearchParams(window.location.search).get("table-motion") === "fast";

  return (
    <div className="hero-copy">
      <a className="back-link" href="/">
        ‹ Arcade home
      </a>
      <h1>Debug games</h1>
      <section className="public-rooms" aria-label="Available games">
        <ul className="public-list">
          <li>
            <form
              className="debug-create"
              onSubmit={(event) => {
                event.preventDefault();
                if (disabled) return;
                const fields = new FormData(event.currentTarget);
                void act({
                  type: "create_debug_room",
                  game: "blackjack",
                  fastMotion,
                  autoStand: fields.has("autoStand"),
                });
              }}
            >
              <div>
                <strong>Blackjack</strong>
                <span className="listing-details">
                  {hands} hands · {cpuCount} CPU opponents
                </span>
                <AutoStandField />
              </div>
              <button
                className="room-button compact primary"
                type="submit"
                disabled={disabled}
              >
                Play blackjack
              </button>
            </form>
          </li>
          <li>
            <form
              className="debug-create"
              onSubmit={(event) => {
                event.preventDefault();
                if (disabled) return;
                const fields = new FormData(event.currentTarget);
                const mode =
                  fields.get("mode") === "9-ball" ? "9-ball" : "8-ball";
                act({
                  type: "create_debug_room",
                  game: "pool",
                  mode,
                  fastMotion,
                });
              }}
            >
              <label className="room-form">
                <strong>Pool</strong>
                <select name="mode" aria-label="Pool mode">
                  <option value="8-ball">8-ball</option>
                  <option value="9-ball">9-ball</option>
                </select>
              </label>
              <button
                className="room-button compact primary"
                type="submit"
                disabled={disabled}
              >
                Play pool
              </button>
            </form>
          </li>
          <li>
            <div>
              <strong>Air hockey</strong>
              <span className="listing-details">
                First to 7 · 1 CPU opponent
              </span>
            </div>
            <button
              className="room-button compact primary"
              type="button"
              disabled={disabled}
              onClick={() =>
                act({
                  type: "create_debug_room",
                  game: "air_hockey",
                  fastMotion,
                })
              }
            >
              Play air hockey
            </button>
          </li>
        </ul>
        {notice && (
          <p className="room-error" role="alert">
            {notice}
          </p>
        )}
      </section>
    </div>
  );
}
