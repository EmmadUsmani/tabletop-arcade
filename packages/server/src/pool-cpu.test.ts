import {
  createPoolBall,
  createPoolGame,
  placePoolCueBall,
  playPoolShot,
} from "@tabletop-arcade/shared";
import { expect, test } from "vitest";
import { choosePoolCpuPlacement, choosePoolCpuShot } from "./pool-cpu";

test.each([2, 3, 6])("a rack with %i CPU seats reaches a winner", (count) => {
  let seed = 3;
  const random = () => {
    seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0;
    return seed / 2 ** 32;
  };
  const seats = Array.from({ length: count }, (_, index) => `cpu-${index}`);
  let state = createPoolGame(seats, random);

  for (let turn = 0; turn < 80 && state.turnId !== null; turn++) {
    const shooter = state.turnId;
    if (state.ballInHand) {
      const position = choosePoolCpuPlacement(state);
      const placed = position && placePoolCueBall(state, shooter, position);
      if (!placed) throw new Error("CPU did not place the cue legally");
      state = placed;
    }
    const shot = choosePoolCpuShot(state, random);
    const next = shot && playPoolShot(state, shooter, shot);
    if (!next) throw new Error("CPU did not take a valid shot");
    if (turn === 0) {
      expect(shot.power).toBeGreaterThan(0.9);
      expect(next.lastShot?.fouls).toEqual([]);
      if (count > 2) expect(next.lastShot?.firstContact).toBe(1);
    }
    state = next;
  }
  expect(seats).toContain(state.winnerId);
  expect(state.turnId).toBeNull();
});

test("aims for the legal 9-ball target with varied aim, power and occasional spin", () => {
  const state = {
    ...createPoolGame(["cpu", "second", "third"]),
    isBreak: false,
    balls: [
      createPoolBall(0, { x: 1.27, y: 0.65 }),
      createPoolBall(1, { x: 1.27, y: 0.4 }),
      createPoolBall(2, { x: 1.45, y: 0.65 }),
      createPoolBall(9, { x: 2, y: 1 }),
    ],
  };
  const left = choosePoolCpuShot(state, () => 0.05);
  const right = choosePoolCpuShot(state, () => 0.95);
  if (!left || !right) throw new Error("Expected a shot for either roll");
  expect(left.direction.x).toBeLessThan(right.direction.x);
  expect(left.power).toBeLessThan(right.power);
  expect(left.tipOffset).not.toEqual({ x: 0, y: 0 });
  expect(right.tipOffset).toEqual({ x: 0, y: 0 });
  for (const shot of [left, right]) {
    expect(playPoolShot(state, "cpu", shot)?.lastShot).toMatchObject({
      firstContact: 1,
      pocketed: [1],
      fouls: [],
    });
  }
});
