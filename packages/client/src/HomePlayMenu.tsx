import {
  airHockeyWinningScore,
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { GameIcon } from "./design/Icons";

const gameDetails = {
  blackjack: "Beat the dealer",
  pool: "8-ball and 9-ball",
  air_hockey: `First to ${airHockeyWinningScore}`,
} satisfies Record<RoomGame, string>;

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
    <section className="home-play" aria-labelledby="play-heading">
      {/* The moulded letters behind the table are the visible title. */}
      <h1 id="play-heading" className="unseen">
        Play
      </h1>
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
            <span className="game-pick-icon">
              <GameIcon game={option} />
            </span>
            <span className="game-pick-label">
              <strong>{roomGameLabels[option]}</strong>
              <small id={`picker-detail-${option}`}>
                {gameDetails[option]}
              </small>
            </span>
          </button>
        ))}
      </fieldset>
      <div className="play-modes">
        <button
          className="room-button primary large"
          type="button"
          onClick={() => selectMode("solo")}
        >
          Single player
        </button>
        <button
          className="room-button large"
          type="button"
          onClick={() => selectMode("multiplayer")}
        >
          Multiplayer
        </button>
      </div>
      {notice && (
        <p className="room-error" role="alert">
          {notice}
        </p>
      )}
    </section>
  );
}
