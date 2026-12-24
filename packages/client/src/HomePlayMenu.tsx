import { type RoomGame, roomGameLabels } from "@tabletop-arcade/shared";
import { useEffect, useRef } from "react";
import { quickPlay } from "./quickPlay";
import { readNickname } from "./SoloEntry";
import type { RoomAction } from "./useRooms";

const doors = ["blackjack", "pool", "air_hockey"] as const;

// Tiny two-frame calico drawn in the same grid as the water glints.
const cat = [
  "..........s..s.",
  ".........sossws",
  ".........soowws",
  ".ss......swdsds",
  "..ss....swwwws.",
  "...sssssowoos..",
  "...swoowwooos..",
  "...swwwwwwwws..",
  "....sswwswss...",
  "....sw.s.sw....",
];
function Tide() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const pen = ref.current?.getContext("2d");
    if (!pen) return;
    const colors: Record<string, string> = {
      s: "#1d1733",
      d: "#1e2547",
      o: "#ec8336",
      w: "#fff0c6",
    };
    let tick = 0;
    function draw(ctx: CanvasRenderingContext2D) {
      ctx.clearRect(0, 0, 480, 300);
      for (let i = 1; i <= 66; i++) {
        const wave = Math.sin(tick * 0.22 + i * 53);
        if (wave < 0.5) continue;
        const x = (i * 113) % 480,
          y = 260 + ((i * 31) % 40);
        ctx.fillStyle = i % 3 ? "#ffda9177" : "#a2ecff99";
        ctx.fillRect(x + Math.round(3 * wave), y, 1 + (i % 6), 1);
      }
      for (let i = 1; i < 32; i++) {
        const x = (i * 157) % 480,
          y = (i * 37) % 75;
        if (Math.sin(i + tick * 0.12) < 0.6) continue;
        ctx.fillStyle = "#fff5c5";
        ctx.fillRect(x, y, 1, 1);
        if (i % 4 === 0) {
          ctx.fillRect(x - 1, y, 3, 1);
          ctx.fillRect(x, y - 1, 1, 3);
        }
      }
      const progress = tick % 930;
      const left = progress < 465;
      const start = left ? progress - 13 : 917 - progress;
      cat.forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
          const color = colors[row[x] ?? ""];
          if (!color) continue;
          ctx.fillStyle = color;
          ctx.fillRect(
            start + (left ? x : 14 - x) + (y === 9 && tick % 6 < 3 ? 1 : 0),
            211 + y - (y < 6 && tick % 6 < 3 ? 1 : 0),
            1,
            1,
          );
        }
      });
      tick++;
    }
    draw(pen);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => draw(pen), 100);
    return () => clearInterval(id);
  }, []);
  return <canvas className="tide" width="480" height="300" ref={ref} />;
}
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
  selectMode: (mode: "solo" | "multiplayer" | "join") => void;
  notice: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
}) {
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      const move =
        event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
      if (move) {
        event.preventDefault();
        buttons.current[(doors.indexOf(game) + move + 3) % 3]?.focus();
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [game]);
  function play(chosen: RoomGame) {
    selectGame(chosen);
    act(quickPlay(chosen, readNickname()));
  }
  return (
    <section className="boardwalk" aria-label="Lantern Pier">
      <Tide />
      <div className="marquee">
        <div className="location">Lantern Pier</div>
        <h1>
          Tabletop <span>Arcade</span>
        </h1>
        <div className="pick">Choose a shop to play solo</div>
      </div>
      <div className="shops">
        {doors.map((door, i) => (
          <button
            type="button"
            className="shop"
            key={door}
            data-door={door}
            ref={(el) => {
              buttons.current[i] = el;
            }}
            onFocus={() => selectGame(door)}
            onMouseEnter={() => selectGame(door)}
            onClick={() => play(door)}
            disabled={disabled}
            aria-label={roomGameLabels[door]}
          >
            <span className="sign">
              <span aria-hidden="true" className="emblem">
                {["♠", "8", ""][i]}
              </span>
              {roomGameLabels[door]}
            </span>
          </button>
        ))}
      </div>
      <div className="pier-actions">
        <button
          type="button"
          aria-label="Single player"
          onClick={() => selectMode("solo")}
        >
          Solo settings
        </button>
        <button
          type="button"
          aria-label="Multiplayer"
          onClick={() => selectMode("multiplayer")}
        >
          Multiplayer
        </button>
        <button type="button" onClick={() => selectMode("join")}>
          Join by code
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
