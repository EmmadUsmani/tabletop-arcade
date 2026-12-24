import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useEffect } from "react";
import { Token } from "./Tokens";
export function HomePlayMenu({
  game,
  selectGame,
  selectMode,
  notice,
  quick,
  disabled,
}: {
  game: RoomGame;
  selectGame: (game: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
  quick: (game: RoomGame) => void;
  disabled: boolean;
}) {
  useEffect(() => {
    function key(e: KeyboardEvent) {
      const games = roomGameSchema.options;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        const next =
          games[(games.indexOf(game) + (e.key === "ArrowRight" ? 1 : 2)) % 3] ??
          game;
        selectGame(next);
        document.getElementById(next)?.focus();
      }
      if (
        e.key === "Enter" &&
        document.activeElement === document.body &&
        !disabled
      )
        quick(game);
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [selectGame, game, disabled, quick]);
  return (
    <section className="dock" aria-label="Choose a game">
      <h1>
        Tabletop <span>Arcade</span>
      </h1>
      <div className="rafts">
        {roomGameSchema.options.map((option) => (
          <button
            type="button"
            id={option}
            key={option}
            disabled={disabled}
            aria-label={roomGameLabels[option]}
            aria-pressed={game === option}
            onPointerEnter={() => selectGame(option)}
            onFocus={() => selectGame(option)}
            onClick={() => quick(option)}
          >
            <Token game={option} />
            <strong>{roomGameLabels[option]}</strong>
          </button>
        ))}
      </div>
      <div className="dock-actions">
        <p>Press enter or pick a game to play vs CPU</p>
        <button
          className="room-button"
          type="button"
          onClick={() => selectMode("solo")}
        >
          Solo settings
        </button>
        <button
          className="room-button primary"
          type="button"
          onClick={() => selectMode("multiplayer")}
        >
          Play with friends
        </button>
        {notice && <p role="alert">{notice}</p>}
      </div>
    </section>
  );
}
