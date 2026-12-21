import { describe, expect, it } from "vitest";
import {
  type AirHockeyState,
  airHockeyPushSteps,
  airHockeyPushTarget,
  airHockeyStepsPerSecond,
  airHockeyTable,
  clampAirHockeyMallet,
  createAirHockey,
  stepAirHockey,
  type Vector2,
} from "./air-hockey";

const { width, length, malletRadius, puckRadius, goalWidth } = airHockeyTable;

function advance(
  state: AirHockeyState,
  steps: number,
  targets = state.mallets,
) {
  for (let i = 0; i < steps; i += 1) state = stepAirHockey(state, targets);
  return state;
}

describe("Air hockey physics", () => {
  it("limits mallets to their own half and advances towards both targets at a capped speed", () => {
    const state = createAirHockey();
    const targets = [
      { x: 2, y: -5 },
      { x: -2, y: 5 },
    ] as const;
    const step = stepAirHockey(state, targets);
    for (const seat of [0, 1] as const) {
      const before = state.mallets[seat];
      const after = step.mallets[seat];
      expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeCloseTo(
        3.8 / 60,
      );
    }
    expect(advance(step, 45, targets).mallets).toEqual([
      { x: width / 2 - malletRadius, y: malletRadius },
      { x: -width / 2 + malletRadius, y: -malletRadius },
    ]);
  });

  it("passes a moving mallet's velocity to the puck between steps", () => {
    const state = {
      ...createAirHockey(),
      mallets: [
        { x: 0, y: 0.145 },
        { x: -0.4, y: -0.7 },
      ],
    } satisfies AirHockeyState;
    const step = stepAirHockey(state, [
      { x: 0, y: malletRadius },
      state.mallets[1],
    ]);
    expect(step.velocity.y).toBeLessThan(-6);
    expect(step.puck.y).toBeLessThan(-0.06);
    expect(step.puck.x).toBeCloseTo(0);
    const gliding = advance(step, 4);
    expect(gliding.velocity.y).toBeGreaterThan(step.velocity.y);
    expect(gliding.velocity.y).toBeLessThan(-5);
  });

  it.each([0, 1] as const)(
    "pushes seat %i forward into the puck without crossing center",
    (seat) => {
      const direction = seat === 0 ? 1 : -1;
      const mallets: [Vector2, Vector2] = [
        { x: 0.4, y: 0.7 },
        { x: 0.4, y: -0.7 },
      ];
      mallets[seat] = { x: 0, y: direction * 0.26 };
      const initial = { ...createAirHockey(), mallets };
      expect(advance(initial, airHockeyPushSteps).puck).toEqual(initial.puck);
      const pushed: [Vector2, Vector2] = [...mallets];
      pushed[seat] = airHockeyPushTarget(seat, mallets[seat]);
      const result = advance(initial, airHockeyPushSteps, pushed);
      expect(result.mallets[seat]).toEqual({
        x: 0,
        y: direction * malletRadius,
      });
      expect(result.puck.y * direction).toBeLessThan(-0.2);
      expect(result.velocity.y * direction).toBeLessThan(-5);
    },
  );

  it("bounces along side and end rails, including the curved goal posts", () => {
    const state = createAirHockey();
    const side = stepAirHockey(
      {
        ...state,
        puck: { x: width / 2 - puckRadius - 0.01, y: 0 },
        velocity: { x: 7, y: 1 },
      },
      state.mallets,
    );
    expect(side.velocity.x).toBeLessThan(-5);
    expect(side.velocity.y).toBeCloseTo(0.995, 2);

    const end = stepAirHockey(
      {
        ...state,
        puck: { x: 0.4, y: -length / 2 + 0.08 },
        velocity: { x: 0, y: -7 },
      },
      state.mallets,
    );
    expect(end.velocity.y).toBeGreaterThan(5);
    expect(end.score).toEqual([0, 0]);

    const post = stepAirHockey(
      {
        ...state,
        puck: { x: goalWidth / 2 - 0.015, y: -length / 2 + 0.08 },
        velocity: { x: 0, y: -7 },
      },
      state.mallets,
    );
    expect(post.velocity.x).toBeLessThan(-3);
    expect(post.velocity.y).toBeGreaterThan(0);
    expect(post.score).toEqual([0, 0]);
  });

  it("keeps a puck pinned by both mallets stable", () => {
    const start = createAirHockey();
    const pinned = advance(start, 40, [
      { x: 0, y: malletRadius },
      { x: 0, y: -malletRadius },
    ]);
    expect(pinned.score).toEqual(start.score);
    expect(pinned.puck.x).toBeCloseTo(0);
    expect(pinned.puck.y).toBeCloseTo(0);
    expect(pinned.velocity).toEqual({ x: 0, y: 0 });
  });

  it("awards the opposite end's goal, holds the serve, and finishes at seven", () => {
    const initial = createAirHockey();
    const towardGoal = {
      ...initial,
      puck: { x: 0, y: 1 },
      velocity: { x: 0, y: 5 },
    };
    const goal = stepAirHockey(towardGoal, initial.mallets);
    expect(goal).toMatchObject({
      score: [0, 1],
      puck: initial.puck,
      mallets: initial.mallets,
      serveTicks: airHockeyStepsPerSecond,
      lastGoal: 1,
      winner: null,
    });
    const ready = advance(goal, airHockeyStepsPerSecond, [
      clampAirHockeyMallet(0, { x: 0, y: 0 }),
      goal.mallets[1],
    ]);
    expect(ready).toMatchObject({
      puck: initial.puck,
      mallets: initial.mallets,
      serveTicks: 0,
    });
    const win = stepAirHockey(
      { ...towardGoal, score: [5, 6] },
      initial.mallets,
    );
    expect(win).toMatchObject({
      score: [5, 7],
      lastGoal: 1,
      winner: 1,
      serveTicks: 0,
    });
    expect(advance(win, 200)).toBe(win);
  });
});
