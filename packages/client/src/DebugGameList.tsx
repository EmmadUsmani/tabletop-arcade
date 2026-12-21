import { blackjackDebugSetup } from "@tabletop-arcade/shared";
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
            <div>
              <strong>Blackjack</strong>
              <span className="listing-details">
                {hands} hands · {cpuCount} CPU opponents
              </span>
            </div>
            <button
              className="room-button compact primary"
              type="button"
              disabled={disabled}
              onClick={() =>
                void act({
                  type: "create_debug_room",
                  game: "blackjack",
                  fastMotion,
                })
              }
            >
              Play blackjack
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
