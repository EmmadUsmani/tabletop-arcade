import {
  type PoolRoomSnapshot,
  type PoolState,
  poolShotTargets,
} from "@tabletop-arcade/shared";
import type { CSSProperties } from "react";
import { poolBallColor } from "./poolBallColors";

function BallIcon({ number }: { number: number }) {
  return (
    <span
      className="scoreboard-ball"
      data-stripe={number > 8}
      style={{ "--ball-color": poolBallColor(number) } as CSSProperties}
      role="img"
      aria-label={`Ball ${number}`}
    >
      <span className="scoreboard-ball-number">{number}</span>
    </span>
  );
}

export function PoolScoreboard({
  state,
  players,
  playerId,
}: {
  state: PoolState;
  players: PoolRoomSnapshot["players"];
  playerId: string;
}) {
  const eightBall = state.mode === "8-ball";
  const onTable = new Set(state.balls.map(({ number }) => number));
  // The rack includes every object ball. A respotted ball is back on the table.
  const pocketed = Array.from(
    { length: eightBall ? 15 : 9 },
    (_, i) => i + 1,
  ).filter((number) => !onTable.has(number));
  const [firstTarget] = poolShotTargets(state);

  return (
    <section
      className="scoreboard pool-scoreboard"
      aria-label="Pool scoreboard"
    >
      <ul className="pool-scoreboard-players" aria-label="Players">
        {state.playerIds.map((id) => {
          const seat = players.find((candidate) => candidate.id === id);
          if (!seat) return null;
          const shooting = id === state.turnId;
          const group = !state.solidsPlayerId
            ? "Open"
            : state.solidsPlayerId === id
              ? "Solids"
              : "Stripes";
          const onEight =
            eightBall &&
            id === state.turnId &&
            !!state.solidsPlayerId &&
            firstTarget === 8;
          return (
            <li key={id} aria-current={shooting || undefined}>
              <span className="scoreboard-name">
                {seat.nickname}
                {id === playerId && <span className="seat-you"> (you)</span>}
              </span>
              {eightBall && (
                <span>
                  {group}
                  {onEight && " · 8"}
                </span>
              )}
              <span className="pool-scoreboard-turn">
                {id === state.winnerId ? "Winner" : shooting ? "Turn" : ""}
              </span>
            </li>
          );
        })}
      </ul>
      <dl className="pool-scoreboard-balls">
        {!eightBall && firstTarget !== undefined && (
          <div className="pool-scoreboard-ball-row">
            <dt>Target</dt>
            <dd>
              <BallIcon number={firstTarget} />
            </dd>
          </div>
        )}
        <div className="pool-scoreboard-ball-row">
          <dt>Pocketed</dt>
          <dd>
            {pocketed.length === 0
              ? "—"
              : pocketed.map((number) => (
                  <BallIcon key={number} number={number} />
                ))}
          </dd>
        </div>
      </dl>
    </section>
  );
}
