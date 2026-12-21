import type { PoolShotSummary, PoolState } from "@tabletop-arcade/shared";

type PoolSeats = readonly { id: string; nickname: string }[];

function poolName(seats: PoolSeats, id: string | null): string {
  return seats.find((seat) => seat.id === id)?.nickname ?? "Player";
}

export function poolNextTurnText(state: PoolState, seats: PoolSeats): string {
  if (state.winnerId)
    return `${poolName(seats, state.winnerId)} wins by forfeit`;
  const next = poolName(seats, state.turnId);
  if (state.ballInHand) return `Ball in hand for ${next}`;
  return state.turnId === state.lastShot?.shooterId
    ? `${next} shoots again`
    : `${next}’s turn`;
}

export function summarizePoolShot(
  before: PoolState,
  after: PoolState,
  seats: PoolSeats,
  revision: number,
): PoolShotSummary {
  const shot = after.lastShot;
  if (!shot) throw new Error("Expected a settled pool shot");
  const shooter = poolName(seats, shot.shooterId);
  const ball = after.mode === "8-ball" ? 8 : 9;
  let next = poolNextTurnText(after, seats);
  if (after.winnerId === shot.shooterId) {
    next = `${shooter} wins on the ${ball}`;
  } else if (after.winnerId) {
    const winner = poolName(seats, after.winnerId);
    next = `${shooter} loses on the ${ball} · ${winner} wins the rack`;
  }

  const summary: PoolShotSummary = {
    revision,
    shooter,
    firstContact:
      shot.firstContact === null
        ? null
        : {
            number: shot.firstContact,
            legal: !shot.fouls.includes("wrong-first-ball"),
          },
    pocketed: shot.pocketed,
    fouls: shot.fouls,
    next,
  };
  if (before.solidsPlayerId === null && after.solidsPlayerId) {
    const solids = poolName(seats, after.solidsPlayerId);
    const other = before.playerIds.find((id) => id !== after.solidsPlayerId);
    const stripes = poolName(seats, other ?? null);
    summary.groups = `${solids} is solids · ${stripes} is stripes`;
  }
  return summary;
}
