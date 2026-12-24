import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useEffect } from "react";

const games = {
  blackjack: { detail: "Five hands", ink: "#873851", light: "#fe8062" },
  pool: { detail: "Eight-ball", ink: "#185153", light: "#59d3af" },
  air_hockey: { detail: "First to 7", ink: "#324579", light: "#7abdff" },
};

function Souvenir({ game }: { game: RoomGame }) {
  return (
    <svg viewBox="0 0 80 46" aria-hidden="true" shapeRendering="crispEdges">
      <ellipse cx="40" cy="41" rx="29" ry="3" fill="#150f2c" opacity=".55" />
      {game === "blackjack" ? (
        <>
          {[-1, 1].map((s) => (
            <g
              key={s}
              transform={`translate(${s < 0 ? 16 : 36},${s < 0 ? 9 : 3}) rotate(${s * 13},12,16)`}
            >
              <rect
                width="24"
                height="33"
                fill="#c88160"
                stroke="#201931"
                strokeWidth="2"
              />
              <rect width="24" height="31" fill="#fff2c0" />
              <g fill={s === 1 ? "#da3542" : "#201931"}>
                <path
                  d="M2 8V4H3V2H6V4H7V8H5V7H4V8ZM4 4V6H5V4Z"
                  fillRule="evenodd"
                />
                <path
                  transform={s === 1 ? "rotate(180,12,16)" : ""}
                  d="M11 9h2v2h2v2h2v2h2v5h-2v1h-4v-2h-2v2H7v-1H5v-5h2v-2h2v-2h2Z"
                />
                {s < 0 && <path d="M11 17h2v5h2v1H9v-1h2Z" />}
              </g>
            </g>
          ))}
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(56,${39 - 4 * i})`}>
              <ellipse rx="11" ry="5" fill="#771937" stroke="#21162b" />
              <path d="M-9 -3v5h2v-5h5v7h4v-7h5v5h2v-5" fill="#f6c18c" />
              <ellipse cy="-2" rx="11" ry="4" fill="#f54945" />
              <ellipse cy="-2" rx="7" ry="2" fill="none" stroke="#ffe791" />
            </g>
          ))}
        </>
      ) : game === "pool" ? (
        <>
          <path d="M6 33L70 1h5L7 36Z" fill="#ffcc77" stroke="#191933" />
          {[
            [26, 23, 12, "#df4b36"],
            [56, 26, 12, "#f6ad26"],
            [39, 26, 16, "#29243d"],
          ].map(([x, y, r, color]) => (
            <g key={x} transform={`translate(${x},${y})`}>
              <circle
                r={r}
                fill={String(color)}
                stroke="#18162b"
                strokeWidth="2"
              />
              <path
                d="M-10 4q10 10 20 0q-10 16 -20 0"
                fill="#00001f"
                opacity=".45"
              />
              <path d="M-9 -5v-3h3v-2h4v3h-3v2" fill="#fff2be" />
            </g>
          ))}
          <circle cx="42" cy="24" r="8" fill="#fff3c8" />
          <path
            fill="#1b1c31"
            fillRule="evenodd"
            d="M39 19h6v10h-6zM41 21v2h2v-2zM41 25v2h2v-2z"
          />
        </>
      ) : (
        <>
          <path
            d="M3 18h27v2H3zm8-6h20v2H11zm-5 13h16v2H6zm4 6h21v2H10z"
            fill="#b7edf4"
          />
          <ellipse
            cx="47"
            cy="29"
            rx="22"
            ry="10"
            fill="#8b2044"
            stroke="#19172e"
            strokeWidth="2"
          />
          <ellipse
            cx="47"
            cy="25"
            rx="22"
            ry="9"
            fill="#fd4a43"
            stroke="#ffb474"
            strokeWidth="2"
          />
          <ellipse cx="48" cy="24" rx="14" ry="6" fill="#ae2540" />
          <path d="M36 25l3-15h16l3 15q-10 5-22 0" fill="#e7303e" />
          <path d="M39 24l2-14h4l-1 15" fill="#ff8c60" />
          <ellipse
            cx="47"
            cy="10"
            rx="9"
            ry="5"
            fill="#ff7558"
            stroke="#ffc27b"
          />
          <ellipse cx="47" cy="10" rx="5" ry="2" fill="#ab253b" />
          <ellipse cx="23" cy="39" rx="12" ry="5" fill="#14132b" />
          <ellipse
            cx="23"
            cy="36"
            rx="12"
            ry="4"
            fill="#39304a"
            stroke="#9c91bb"
          />
        </>
      )}
      <path
        d="M9 4h1v3h3v1h-3v3H9V8H6V7h3zm61 14h1v2h2v1h-2v2h-1v-2h-2v-1h2Z"
        fill="#fff6bf"
      />
    </svg>
  );
}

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
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const list = roomGameSchema.options;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const next =
          list[(list.indexOf(game) + (e.key === "ArrowLeft" ? 2 : 1)) % 3];
        if (next) {
          selectGame(next);
          document
            .querySelector<HTMLButtonElement>(`[data-ticket="${next}"]`)
            ?.focus();
        }
      }
      if (
        e.key === "Enter" &&
        (document.activeElement === document.body ||
          document.activeElement?.matches(
            "[data-ticket][aria-pressed=true]",
          )) &&
        !disabled
      ) {
        e.preventDefault();
        play();
      }
    }
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [game, selectGame, disabled, play]);
  return (
    <section className="station">
      <h1>
        TABLETOP <span>ARCADE</span>
      </h1>
      <div className="tickets">
        {roomGameSchema.options.map((id, i) => (
          <button
            key={id}
            type="button"
            aria-label={roomGameLabels[id]}
            aria-pressed={game === id}
            data-ticket={id}
            style={{
              backgroundColor: games[id].ink,
              borderColor: games[id].light,
            }}
            onClick={() => selectGame(id)}
          >
            <small style={{ color: games[id].light }}>0{i + 1}</small>
            <Souvenir game={id} />
            <strong>{roomGameLabels[id]}</strong>
            <span>{games[id].detail}</span>
          </button>
        ))}
      </div>
      <div className="depart">
        <button
          type="button"
          onClick={() => selectMode("solo")}
          aria-label="Single player"
        >
          Solo settings
        </button>
        <button type="button" disabled={disabled} onClick={play}>
          ▶ Play vs CPU
        </button>
        <button
          type="button"
          onClick={() => selectMode("multiplayer")}
          aria-label="Multiplayer"
        >
          Multiplayer
        </button>
      </div>
      {notice && <p role="alert">{notice}</p>}
    </section>
  );
}
