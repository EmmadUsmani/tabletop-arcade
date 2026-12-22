import {
  createPoolBall,
  createPoolGame,
  type PoolBall,
  type PoolVector,
  poolTable,
} from "@tabletop-arcade/shared";

const { ballRadius, length, width } = poolTable;
export const homeCueSpot = { x: 0.99, y: width / 2 };
export const homePoolRack = createPoolGame(
  ["one", "two"],
  () => 0.35,
).balls.map((ball) =>
  ball.number === 0 ? createPoolBall(0, homeCueSpot) : ball,
);

export function poolBallMoves(ball: PoolBall) {
  return Boolean(
    ball.velocity.x ||
      ball.velocity.y ||
      ball.spin.x ||
      ball.spin.y ||
      ball.spin.z,
  );
}

export function homePoolDrop(
  balls: readonly PoolBall[],
  number: number,
  point: PoolVector,
) {
  const position = {
    x: Math.max(ballRadius, Math.min(length - ballRadius, point.x)),
    y: Math.max(ballRadius, Math.min(width - ballRadius, point.y)),
  };
  const clearance = 2 * ballRadius + 0.0001;
  const blocked = balls.some(
    (ball) =>
      ball.number !== number &&
      (position.x - ball.position.x) ** 2 +
        (position.y - ball.position.y) ** 2 <
        clearance ** 2,
  );
  return blocked ? undefined : position;
}

export function respotHomeCue(balls: readonly PoolBall[]) {
  for (let offset = 0; offset <= homeCueSpot.x; offset += 2 * ballRadius) {
    const spot = homePoolDrop(balls, 0, {
      x: homeCueSpot.x - offset,
      y: homeCueSpot.y,
    });
    if (spot) return createPoolBall(0, spot);
  }
  // The table can only hold fifteen object balls. This row has space for
  // more than twice that many non-overlapping placements.
  for (
    let x = ballRadius;
    x <= length - ballRadius;
    x += 4 * ballRadius + 0.001
  ) {
    const spot = homePoolDrop(balls, 0, { x, y: homeCueSpot.y });
    if (spot) return createPoolBall(0, spot);
  }
}
