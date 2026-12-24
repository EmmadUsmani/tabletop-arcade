import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { FlightLog } from "./Flock";

const flights = {
  blackjack: ["01", "Sunny", "5 hands"],
  pool: ["02", "Pip", "8-ball"],
  air_hockey: ["03", "Skipper", "First to 7"],
};
export function HomePlayMenu({
  game,
  selectGame,
  selectMode,
  notice,
  play,
  disabled,
}: {
  game: RoomGame;
  selectGame: (game: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
  play: () => void;
  disabled: boolean;
}) {
  return (
    <section className="departures">
      <FlightLog />
      <div className="flight-title">
        <h1>
          Fowl
          <br />
          <span>Play</span>
        </h1>
        <button
          type="button"
          disabled={disabled}
          onClick={play}
          className="launch"
        >
          Play {roomGameLabels[game]} <span>➜</span>
        </button>
        <button
          type="button"
          className="tune"
          onClick={() => selectMode("solo")}
        >
          1 CPU · {flights[game][2]} <strong>Change</strong>
        </button>
        <button
          type="button"
          className="together"
          onClick={() => selectMode("multiplayer")}
        >
          Play with friends
        </button>
        {notice && <p role="alert">{notice}</p>}
      </div>
      <nav aria-label="Choose a game">
        {roomGameSchema.options.map((g) => (
          <button
            type="button"
            key={g}
            aria-label={roomGameLabels[g]}
            aria-pressed={game === g}
            onClick={() => selectGame(g)}
          >
            <i data-bird={g}>
              <b />
            </i>
            <span>
              <small>
                {flights[g][1]} • {flights[g][0]}
              </small>
              {roomGameLabels[g]}
            </span>
          </button>
        ))}
      </nav>
    </section>
  );
}
