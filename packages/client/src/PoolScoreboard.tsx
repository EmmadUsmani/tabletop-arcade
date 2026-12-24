import {
  type PoolFoul,
  type PoolRoomSnapshot,
  type PoolShotSummary,
  type PoolState,
  poolShotTargets,
} from "@tabletop-arcade/shared";
import type { CSSProperties } from "react";
import { PieceIcon } from "./design/Icons";
import { poolPieceColors } from "./design/palette";
import { poolBallColor } from "./poolBallColors";

const foulText: Record<PoolFoul, string> = {
  scratch: "Scratch",
  "no-contact": "No object ball hit",
  "wrong-first-ball": "Wrong ball hit first",
  "illegal-break": "Break needs a pot or four object balls to hit a rail",
  "no-rail-or-pocket": "No rail or pocket after contact",
  "ball-off-table": "Ball off the table",
};

export function BallIcon({
  number,
  empty = false,
}: {
  number: number;
  empty?: boolean;
}) {
  return (
    <span
      className="scoreboard-ball"
      data-stripe={number > 8}
      data-empty={empty || undefined}
      style={{ "--ball-color": poolBallColor(number) } as CSSProperties}
      role="img"
      aria-label={number === 0 ? "Cue ball" : `Ball ${number}`}
    >
      {number !== 0 && <span className="scoreboard-ball-number">{number}</span>}
    </span>
  );
}

export function PoolSummaryCard({ summary }: { summary: PoolShotSummary }) {
  const { shooter, firstContact, pocketed, fouls, groups, next } = summary;
  return (
    <section
      className="pool-summary"
      aria-label="Shot summary"
      data-tone={fouls.length ? "foul" : pocketed.length ? "pot" : "miss"}
    >
      <h2>{shooter}’s shot</h2>
      <dl>
        <div>
          <dt>First hit</dt>
          <dd>
            {firstContact ? (
              <>
                <BallIcon number={firstContact.number} />
                <span data-illegal={!firstContact.legal}>
                  {firstContact.legal ? "Legal" : "Illegal"}
                </span>
              </>
            ) : (
              "None"
            )}
          </dd>
        </div>
        <div>
          <dt>Pocketed</dt>
          <dd>
            {pocketed.length
              ? pocketed.map((number) => (
                  <BallIcon key={number} number={number} />
                ))
              : "None"}
          </dd>
        </div>
      </dl>
      {fouls.length > 0 && (
        <p className="pool-summary-fouls">
          {fouls.map((foul) => foulText[foul]).join(" · ")}
        </p>
      )}
      {groups && <p>{groups}</p>}
      <p className="pool-summary-next">{next}</p>
    </section>
  );
}

function recentTurnText(summary: PoolShotSummary) {
  if (summary.fouls[0]) return foulText[summary.fouls[0]];
  if (summary.pocketed.length) return `Pocketed ${summary.pocketed.join(", ")}`;
  return "No balls pocketed";
}

export function PoolScoreboard({
  state,
  players,
  playerId,
  recentTurns,
  showingSummary,
}: {
  state: PoolState;
  players: PoolRoomSnapshot["players"];
  playerId: string;
  recentTurns: readonly PoolShotSummary[];
  showingSummary: boolean;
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
      data-players={state.playerIds.length}
      data-grouped={!!state.solidsPlayerId || undefined}
      aria-label="Pool scoreboard"
    >
      <ul className="pool-scoreboard-players" aria-label="Players">
        {state.playerIds.map((id, index) => {
          const seat = players.find((candidate) => candidate.id === id);
          if (!seat) return null;
          const shooting = !showingSummary && id === state.turnId;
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
            <li
              key={id}
              aria-current={shooting || undefined}
              data-winner={id === state.winnerId || undefined}
            >
              <PieceIcon
                color={poolPieceColors[index % poolPieceColors.length]}
              />
              <span className="scoreboard-name">
                {seat.nickname}
                {id === playerId && <span className="seat-you"> (you)</span>}
              </span>
              {eightBall && (
                <span className="pool-scoreboard-group">
                  {group}
                  {onEight && " · 8"}
                </span>
              )}
              {eightBall && state.solidsPlayerId && (
                <span className="rack-slots" aria-hidden="true">
                  {[1, 2, 3, 4, 5, 6, 7].map((slot) => {
                    const number = group === "Solids" ? slot : slot + 8;
                    return (
                      <BallIcon
                        key={number}
                        number={number}
                        empty={!pocketed.includes(number)}
                      />
                    );
                  })}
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
      {recentTurns.length > 0 && (
        <div className="pool-recent-turns">
          <h2 id="pool-recent-heading">Recent turns</h2>
          <ol aria-labelledby="pool-recent-heading">
            {recentTurns.map((summary) => {
              const text = `${summary.shooter} · ${recentTurnText(summary)}`;
              return (
                <li key={summary.revision} title={text}>
                  {text}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
