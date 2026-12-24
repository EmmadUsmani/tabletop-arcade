import {
  type RoomGame,
  roomGameLabels,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useState } from "react";
import type { RoomAction } from "./useRooms";

export function Crest() {
  return (
    <svg
      width="53"
      height="46"
      viewBox="0 0 60 50"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M9 32 4 19l26-7 26 7-5 13M30 13v20M15 16V9h30v7M24 9V3h12v6" />
      <path d="M2 35q7-6 14 0t14 0 14 0 14 0M2 42q7-6 14 0t14 0 14 0 14 0" />
      <path d="M11 22l13-4m12 0 13 4" strokeWidth="3" />
    </svg>
  );
}

export function HomePlayMenu({
  selectGame,
  selectMode,
  notice,
  act,
  disabled,
}: {
  selectGame: (game: RoomGame) => void;
  selectMode: (mode: "solo" | "multiplayer") => void;
  notice: string;
  act: (intent: RoomAction) => void;
  disabled: boolean;
}) {
  const [host, setHost] = useState(false);
  function board(game: RoomGame) {
    selectGame(game);
    if (host) {
      selectMode("multiplayer");
      return;
    }
    let nickname = "Me";
    try {
      nickname =
        localStorage
          .getItem("tabletop-arcade:solo-nickname")
          ?.trim()
          .slice(0, 24) || nickname;
    } catch {}
    act({
      type: "create_solo_room",
      nickname,
      settings:
        game === "blackjack"
          ? { game, cpuCount: 1, hands: 10, autoStand: false }
          : { game, cpuCount: 1 },
    });
  }
  return (
    <>
      <section className="moorings" aria-label="Choose a game">
        {roomGameSchema.options.map((game, i) => (
          <button
            key={game}
            type="button"
            data-berth={game}
            onClick={() => board(game)}
            disabled={disabled}
            aria-label={roomGameLabels[game]}
          >
            <span className="placard">
              <small>
                {host ? "HOST" : "PLAY"} / 0{i + 1}
              </small>
              <strong>{roomGameLabels[game]}</strong>
              <span className="pointer">↗</span>
            </span>
          </button>
        ))}
      </section>
      <footer className="promenade">
        <div className="location">
          <small>Deck 07</small>Observation Lounge
        </div>
        <div className="passage">
          <button
            type="button"
            aria-pressed={!host}
            onClick={() => setHost(false)}
          >
            Single player
          </button>
          <button
            type="button"
            aria-pressed={host}
            onClick={() => setHost(true)}
          >
            Host friends
          </button>
        </div>
        {host ? (
          <span>Select a table to host</span>
        ) : (
          <button
            type="button"
            className="tune"
            onClick={() => selectMode("solo")}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              stroke="currentColor"
              fill="none"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M1 6h5m4 0h9M1 14h10m4 0h4" />
              <circle cx="8" cy="6" r="2" />
              <circle cx="13" cy="14" r="2" />
            </svg>
            Game settings
          </button>
        )}
      </footer>
      {notice && (
        <p role="alert" className="deck-alert">
          {notice}
        </p>
      )}
    </>
  );
}
