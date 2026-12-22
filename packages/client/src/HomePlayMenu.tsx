import {
  airHockeyWinningScore,
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";

const gameDetails = {
  blackjack: { icon: "♠", detail: "Beat the dealer" },
  pool: { icon: "8", detail: "8-ball and 9-ball" },
  air_hockey: { icon: "", detail: `First to ${airHockeyWinningScore}` },
} satisfies Record<RoomGame, { icon: string; detail: string }>;

export function HomePlayMenu({
  game,
  selectGame,
  selectMode,
  notice,
}: {
  game: RoomGame;
  selectGame: (game: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
}) {
  return (
    <section className="menu-panel home-play" aria-labelledby="play-heading">
      <h1 id="play-heading">Play</h1>
      <div className="play-modes">
        <button
          className="room-button primary"
          type="button"
          onClick={() => selectMode("solo")}
        >
          Single player
        </button>
        <button
          className="room-button primary"
          type="button"
          onClick={() => selectMode("multiplayer")}
        >
          Multiplayer
        </button>
      </div>
      <fieldset className="game-picker" aria-label="Choose a game">
        {roomGameSchema.options.map((option) => (
          <button
            key={option}
            className="game-pick"
            data-game={option}
            aria-pressed={option === game}
            aria-label={roomGameLabels[option]}
            aria-describedby={`picker-detail-${option}`}
            type="button"
            onClick={() => selectGame(option)}
          >
            <span className="game-pick-icon" aria-hidden="true">
              {gameDetails[option].icon}
            </span>
            <span className="game-pick-label">
              <strong>{roomGameLabels[option]}</strong>
              <small id={`picker-detail-${option}`}>
                {gameDetails[option].detail}
              </small>
            </span>
          </button>
        ))}
      </fieldset>
      {notice && (
        <p className="room-error" role="alert">
          {notice}
        </p>
      )}
    </section>
  );
}
