import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useEffect } from "react";
import { readNickname } from "./SoloEntry";
import type { RoomAction } from "./useRooms";

export function HomePlayMenu({
  game,
  selectGame,
  selectMode,
  notice,
  act,
  disabled,
}: {
  game: RoomGame;
  selectGame: (game: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
}) {
  const games = roomGameSchema.options;
  function start(option: RoomGame) {
    selectGame(option);
    if (disabled) return;
    act({
      type: "create_solo_room",
      nickname: readNickname() || "Me",
      settings:
        option === "blackjack"
          ? { game: option, cpuCount: 1, hands: 5, autoStand: false }
          : { game: option, cpuCount: 1 },
    });
  }
  useEffect(() => {
    function choose(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const next =
          games[(games.indexOf(game) + (e.key === "ArrowLeft" ? 2 : 1)) % 3] ??
          game;
        selectGame(next);
        document.getElementById(next)?.focus();
      }
      if (e.key === "Enter" && e.target === document.body) start(game);
    }
    window.addEventListener("keydown", choose);
    return () => window.removeEventListener("keydown", choose);
  });
  return (
    <section className="hall" aria-label="Choose a game">
      <h1>
        TABLETOP<span className="subtitle">ARCADE</span>
      </h1>
      <div className="stations">
        {games.map((option) => (
          <button
            key={option}
            id={option}
            type="button"
            aria-label={roomGameLabels[option]}
            disabled={disabled}
            onFocus={() => selectGame(option)}
            onMouseEnter={() => selectGame(option)}
            onClick={() => start(option)}
            data-active={game === option}
          >
            <span>{roomGameLabels[option]}</span>
          </button>
        ))}
      </div>
      <div className="hall-footer">
        <p>{notice || "Choose a table to play against CPU"}</p>
        <div>
          <button
            className="room-button"
            aria-label="Single player"
            type="button"
            onClick={() => selectMode("solo")}
          >
            Solo settings
          </button>
          <button
            className="room-button primary"
            aria-label="Multiplayer"
            type="button"
            onClick={() => selectMode("multiplayer")}
          >
            Play with friends
          </button>
        </div>
      </div>
    </section>
  );
}
