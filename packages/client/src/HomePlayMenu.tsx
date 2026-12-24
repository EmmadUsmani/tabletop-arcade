import {
  airHockeyWinningScore,
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { GameArt } from "./ClubArt";

const gameDetails = {
  blackjack: { icon: "♠", detail: "Beat the dealer without going over 21." },
  pool: { icon: "8", detail: "Take your shot in 8-ball or 9-ball." },
  air_hockey: {
    icon: "",
    detail: `First to ${airHockeyWinningScore} goals wins.`,
  },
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
      <div className="edition">
        <b>0{roomGameSchema.options.indexOf(game) + 1}</b>{" "}
        {game === "pool" ? "2–6" : game === "blackjack" ? "1–7" : "2"} players
      </div>
      <h1 key={game} id="play-heading">
        {roomGameLabels[game]}
      </h1>
      <p className="subtitle">{gameDetails[game].detail}</p>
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
              <GameArt game={option} />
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
      {notice && (
        <p className="room-error" role="alert">
          {notice}
        </p>
      )}
    </section>
  );
}
