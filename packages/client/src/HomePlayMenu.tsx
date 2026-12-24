import { type RoomGame, roomGameLabels } from "@tabletop-arcade/shared";
import { useEffect } from "react";

const games = ["pool", "blackjack", "air_hockey"] as const;
const details = {
  pool: ["2–6 players", "8-ball & 9-ball"],
  blackjack: ["1–7 players", "Beat the dealer"],
  air_hockey: ["2 players", "First to 7"],
};
export function Mark() {
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M0 9 20 0 40 9 20 18ZM0 15 17 23V40L10 37V27L0 22ZM23 23 40 15V22L30 27V37L23 40Z"
      />
    </svg>
  );
}
function GameIcon({ game }: { game: RoomGame }) {
  return (
    <svg
      viewBox="0 0 40 40"
      width="36"
      height="36"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      {game === "pool" ? (
        <>
          <circle cx="20" cy="20" r="16" />
          <circle cx="19" cy="15" r="4" />
          <circle cx="19" cy="24" r="5" />
        </>
      ) : game === "blackjack" ? (
        <>
          <path d="M10 31 3 9l17-5 1 4M13 10l19 3-4 24-19-3Z" />
          <path fill="currentColor" d="m21 18 4 6-6 5-3-6Z" />
        </>
      ) : (
        <>
          <ellipse cx="18" cy="26" rx="15" ry="7" />
          <path
            d="M3 26v4c1 9 29 9 30 0v-4M12 24l1-13a5 3 0 0 1 10 0l1 13q-6 4-12 0Z"
            fill="var(--plate)"
          />
          <ellipse cx="32" cy="8" rx="6" ry="3" />
        </>
      )}
    </svg>
  );
}
export function HomePlayMenu({
  game,
  selectGame,
  selectMode,
  notice,
  quick,
  disabled,
}: {
  game: RoomGame;
  selectGame: (g: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
  quick: () => void;
  disabled: boolean;
}) {
  const i = games.indexOf(game);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (["ArrowLeft", "ArrowRight"].includes(e.key))
        selectGame(games[(i + (e.key === "ArrowLeft" ? 2 : 1)) % 3] ?? "pool");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [i, selectGame]);
  return (
    <section className="showcase">
      <div className="title-block" key={game}>
        <div className="edition">
          <i /> TABLE 0{i + 1}
        </div>
        <h1>{roomGameLabels[game]}</h1>
        <p>
          {details[game][1]} <b> / </b> {details[game][0]}
        </p>
        <div className="launch">
          <button
            type="button"
            className="instant"
            onClick={quick}
            disabled={disabled}
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <path fill="currentColor" d="M3 1v14l12-7Z" />
            </svg>
            Quick play
          </button>
          <button type="button" onClick={() => selectMode("multiplayer")}>
            Host room <span>↗</span>
          </button>
        </div>
        <button
          className="configure"
          type="button"
          onClick={() => selectMode("solo")}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            stroke="currentColor"
            fill="none"
            strokeWidth="1.5"
            aria-hidden="true"
          >
            <path d="M1 5h4m4 0h8M1 13h8m4 0h4" />
            <circle cx="7" cy="5" r="2" />
            <circle cx="11" cy="13" r="2" />
          </svg>
          Solo settings
        </button>
        {notice && <p role="alert">{notice}</p>}
      </div>
      <nav className="table-picker" aria-label="Choose a game">
        {games.map((g, j) => (
          <button
            type="button"
            key={g}
            aria-label={roomGameLabels[g]}
            aria-pressed={g === game}
            onClick={() => selectGame(g)}
          >
            <GameIcon game={g} />
            {roomGameLabels[g]}
            <small>0{j + 1}</small>
          </button>
        ))}
      </nav>
    </section>
  );
}
