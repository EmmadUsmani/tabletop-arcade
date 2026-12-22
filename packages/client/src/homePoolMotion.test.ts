import {
  createPoolBall,
  poolTable,
  stepPoolPhysics,
  strikePoolCueBall,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import {
  homeCueSpot,
  homePoolDrop,
  homePoolRack,
  poolBallMoves,
  respotHomeCue,
} from "./homePoolMotion";

describe("home pool", () => {
  it("contains a full rack and scatters the object balls from a cue strike", () => {
    const [cue, ...rack] = homePoolRack;
    if (!cue) throw new Error("Expected a cue ball in the rack");
    expect(homePoolRack).toHaveLength(16);
    expect(homePoolRack.some(poolBallMoves)).toBe(false);
    let balls = [
      strikePoolCueBall(cue, {
        direction: { x: 1, y: 0 },
        power: 0.48,
        tipOffset: { x: 0, y: 0 },
      }),
      ...rack,
    ];
    for (let step = 0; step < 90; step += 1) {
      balls = [...stepPoolPhysics(balls).balls];
    }
    expect(
      balls.filter((ball) => ball.number && poolBallMoves(ball)).length,
    ).toBeGreaterThan(3);
  });

  it("clamps a dragged ball at the rail and rejects an overlapping drop", () => {
    const cue = createPoolBall(0, homeCueSpot);
    const other = createPoolBall(1, { x: 1.4, y: 0.4 });
    expect(homePoolDrop([cue, other], 0, other.position)).toBeUndefined();
    expect(homePoolDrop([cue, other], 0, { x: 3, y: -2 })).toEqual({
      x: poolTable.length - poolTable.ballRadius,
      y: poolTable.ballRadius,
    });
  });

  it("respots a pocketed cue ball clear of balls on and behind the cue spot", () => {
    const blocked = Array.from({ length: 15 }, (_, index) =>
      createPoolBall(index + 1, {
        x: 0.04 + index * 0.069,
        y: homeCueSpot.y,
      }),
    );
    const cue = respotHomeCue(blocked);
    expect(cue?.number).toBe(0);
    expect(cue?.position.x).toBeGreaterThan(homeCueSpot.x);
    if (!cue) throw new Error("Expected the cue ball to respot");
    expect(homePoolDrop(blocked, 0, cue.position)).toEqual(cue.position);
  });
});
