import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";

const details = {
  blackjack: ["1–7", "21 · Dealer stands on 17"],
  pool: ["2–6", "8-ball / 9-ball"],
  air_hockey: ["2", "First to 7"],
};
export function HomePlayMenu({
  open,
  play,
  disabled,
  notice,
}: {
  open: (game: RoomGame, mode: "solo" | "multiplayer") => void;
  play: (game: RoomGame) => void;
  disabled: boolean;
  notice: string;
}) {
  return (
    <section className="gallery" aria-label="Choose a game">
      {roomGameSchema.options.map((game, i) => (
        <article key={game} className="poster">
          <img src={`/club/${game}.webp`} alt="" />
          <div className="edition">
            <span>0{i + 1}</span>
            <span>{details[game][0]} players</span>
          </div>
          <div className="caption">
            <p>{details[game][1]}</p>
            <h1>{roomGameLabels[game]}</h1>
            <div className="start-row">
              <button
                type="button"
                className="quick"
                disabled={disabled}
                onClick={() => play(game)}
                aria-label={`Quick play ${roomGameLabels[game]}`}
              >
                <span aria-hidden="true">▶</span> Play solo
              </button>
              <button
                type="button"
                title="Solo settings"
                aria-label={`Configure ${roomGameLabels[game]}`}
                onClick={() => open(game, "solo")}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M2 7H8M12 7H22M2 17H14M18 17H22" />
                  <circle cx="10" cy="7" r="2.5" />
                  <circle cx="16" cy="17" r="2.5" />
                </svg>
              </button>
              <button
                type="button"
                onClick={() => open(game, "multiplayer")}
                aria-label={`Host ${roomGameLabels[game]}`}
              >
                Host room
              </button>
            </div>
          </div>
        </article>
      ))}
      {notice && (
        <p role="alert" className="room-error">
          {notice}
        </p>
      )}
    </section>
  );
}
