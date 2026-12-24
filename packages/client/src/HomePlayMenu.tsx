import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useEffect, useEffectEvent } from "react";
import { readNickname } from "./SoloEntry";
import type { RoomAction } from "./useRooms";

const details = {
  blackjack: "10 hands",
  pool: "8-ball",
  air_hockey: "First to 7",
};
const games = roomGameSchema.options;
const scenes = {
  blackjack: () => import("./TablePreview"),
  pool: () => import("./PoolScene"),
  air_hockey: () => import("./AirHockeyScene"),
};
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
  act: (action: RoomAction) => void;
  disabled: boolean;
}) {
  function highlight(next: RoomGame) {
    selectGame(next);
    // Start downloading on intent. Keep first paint free of WebGL.
    void scenes[next]().catch(() => {
      /* ScenePreview handles a failed load on entry. */
    });
  }
  function ride(next: RoomGame) {
    if (disabled) return;
    selectGame(next);
    act({
      type: "create_solo_room",
      nickname: readNickname() || "Me",
      settings:
        next === "blackjack"
          ? { game: next, cpuCount: 1, hands: 10, autoStand: false }
          : { game: next, cpuCount: 1 },
    });
  }
  const navigate = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "Enter" && event.target === document.body) {
      ride(game);
      return;
    }
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    const next =
      games[(games.indexOf(game) + (event.key === "ArrowRight" ? 1 : 2)) % 3];
    if (next) {
      selectGame(next);
      document.getElementById(next)?.focus();
    }
  });
  useEffect(() => {
    const key = (e: KeyboardEvent) => navigate(e);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  return (
    <section className="station" aria-label="Tabletop Arcade">
      <h1>Sunset Limited</h1>
      <div className="cars">
        {games.map((option, index) => (
          <button
            key={option}
            id={option}
            type="button"
            className="car"
            disabled={disabled}
            aria-label={roomGameLabels[option]}
            aria-describedby={`${option}-rules`}
            onFocus={() => highlight(option)}
            onPointerEnter={() => highlight(option)}
            onClick={() => ride(option)}
            data-lit={game === option}
          >
            <span className="glass">
              <i />
            </span>
            <strong>{roomGameLabels[option]}</strong>
            <span id={`${option}-rules`}>
              0{index + 1} &nbsp; / &nbsp; {details[option]}
            </span>
          </button>
        ))}
      </div>
      <div className="platform">
        <span>Choose a window to play vs CPU</span>
        <button
          type="button"
          className="room-button"
          aria-label="Single player"
          onClick={() => selectMode("solo")}
        >
          Solo settings
        </button>
        <button
          type="button"
          className="room-button primary"
          aria-label="Multiplayer"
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
