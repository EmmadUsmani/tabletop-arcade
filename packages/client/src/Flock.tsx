import {
  type RoomGame,
  type RoomSnapshot,
  roomGameSchema,
} from "@tabletop-arcade/shared";
import { useEffect, useState } from "react";

export const routes = {
  blackjack: { name: "Sunny", task: "Win a hand" },
  pool: { name: "Pip", task: "Pot a ball without a foul" },
  air_hockey: { name: "Skipper", task: "Score a goal" },
};
const key = (game: RoomGame) => `fowl-play:wingmate:${game}`;
export function recruited(game: RoomGame) {
  try {
    return localStorage.getItem(key(game)) === "yes";
  } catch {
    return false;
  }
}

export function earned(room: RoomSnapshot, id: string) {
  if (room.debugAutoplay !== undefined) return false;
  switch (room.game) {
    case "blackjack":
      return room.blackjack?.players
        .find((p) => p.id === id)
        ?.hands.some((h) => h.outcome === "win" || h.outcome === "blackjack");
    case "pool": {
      const shot = room.pool?.state.lastShot;
      return (
        shot?.shooterId === id &&
        !shot.fouls.length &&
        shot.pocketed.some((n) => n > 0)
      );
    }
    case "air_hockey":
      return room.airHockey?.seats.some(
        (p, i) => p.id === id && (room.airHockey?.frame.score[i] ?? 0) > 0,
      );
  }
}
export function Recruitment({ room, id }: { room: RoomSnapshot; id: string }) {
  const [show, setShow] = useState(false);
  const success = earned(room, id);
  useEffect(() => {
    if (!success || recruited(room.game)) return;
    try {
      localStorage.setItem(key(room.game), "yes");
      setShow(true);
    } catch {
      return;
    }
  }, [success, room.game]);
  useEffect(() => {
    if (!show) return;
    const timer = setTimeout(() => setShow(false), 3400);
    return () => clearTimeout(timer);
  }, [show]);
  return show ? (
    <div className="joined" role="status">
      ★ {routes[room.game].name} joined your flock!
    </div>
  ) : null;
}
export function FlightLog() {
  const games = roomGameSchema.options;
  return (
    <div className="log">
      <button type="button" popoverTarget="logbook">
        ★ My flock · {games.filter(recruited).length}/3
      </button>
      <section popover="auto" id="logbook">
        <h2>My flock</h2>
        <p>
          Earn a wingmate in each game. They’ll fly beside you on the home
          screen.
        </p>
        {games.map((g) => (
          <div key={g}>
            <strong>{routes[g].name}</strong>
            <span>{recruited(g) ? "★ Flying with you" : routes[g].task}</span>
          </div>
        ))}
        <small>Saved in this browser</small>
      </section>
    </div>
  );
}
