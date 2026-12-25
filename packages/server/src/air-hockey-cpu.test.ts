import {
  type AirHockeyState,
  airHockeyStepsPerSecond,
  airHockeyTable,
  createAirHockey,
  stepAirHockey,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { RoomAirHockey } from "./air-hockey";
import { AirHockeyCpu, airHockeyCpuLevels } from "./air-hockey-cpu";

const seats = [
  { id: "human", nickname: "Rae" },
  { id: "cpu", nickname: "CPU 1" },
] as const;

it("reacts to a delayed puck position and limits the CPU's travel per tick", () => {
  const cpu = new AirHockeyCpu(1);
  const state: AirHockeyState = {
    ...createAirHockey(),
    puck: { x: 0.2, y: -0.25 },
    velocity: { x: 0.4, y: -2 },
  };
  const initial = state.mallets[1];
  const changed = { ...state, puck: { x: -0.2, y: -0.5 } };
  expect(cpu.move(state)).toEqual(initial);
  expect(cpu.move({ ...changed, tick: 11 })).toEqual(initial);
  const reaction = cpu.move({ ...changed, tick: 12 });
  expect(reaction.x).toBeGreaterThan(initial.x);
  expect(reaction.y).toBeLessThan(initial.y);
  expect(
    Math.hypot(reaction.x - initial.x, reaction.y - initial.y),
  ).toBeCloseTo(2.55 / airHockeyStepsPerSecond, 6);
  cpu.reset();
  expect(cpu.move({ ...changed, tick: 13 })).toEqual(initial);
});

it.each([
  { seat: 0, x: -0.52, depth: 0.97 },
  { seat: 0, x: 0.52, depth: 0.97 },
  { seat: 1, x: -0.52, depth: 0.97 },
  { seat: 1, x: 0.52, depth: 0.97 },
  {
    seat: 1,
    x: 0.48,
    depth: airHockeyTable.length / 2 - airHockeyTable.puckRadius,
  },
  {
    seat: 1,
    x: airHockeyTable.width / 2 - airHockeyTable.puckRadius,
    depth: 0.76,
  },
  { seat: 1, x: 0.1, depth: 0.75 },
] as const)(
  "seat $seat gets back and clears a loose puck from x=$x, depth=$depth",
  ({ seat, x, depth }) => {
    const cpu = new AirHockeyCpu(seat);
    const side = seat === 0 ? 1 : -1;
    let state = { ...createAirHockey(), puck: { x, y: side * depth } };
    let gotBack = false;
    while (state.tick < 120 && state.rally === 0 && side * state.puck.y > 0.3) {
      const targets: [...AirHockeyState["mallets"]] = [...state.mallets];
      targets[seat] = cpu.move(state);
      state = stepAirHockey(state, targets);
      gotBack ||= side * state.mallets[seat].y > 0.9;
    }
    expect(gotBack).toBe(true);
    expect(state.rally).toBe(0);
    expect(side * state.puck.y).toBeLessThan(0.3);
    expect(side * state.velocity.y).toBeLessThan(0);
  },
);

it("returns an incoming shot after it banks off a side rail", () => {
  const cpu = new AirHockeyCpu(1);
  let state = {
    ...createAirHockey(),
    puck: { x: 0.44, y: -0.14 },
    velocity: { x: 2.2, y: -2.6 },
  };
  let bounced = false;
  while (state.tick < 75 && state.rally === 0 && state.velocity.y < 0) {
    state = stepAirHockey(state, [state.mallets[0], cpu.move(state)]);
    bounced ||= state.velocity.x < 0;
  }
  expect(bounced).toBe(true);
  expect(state.rally).toBe(0);
  expect(state.velocity.y).toBeGreaterThan(0.1);
});

it("takes an off-center shot and leaves time for a human to score first", () => {
  const solo = new RoomAirHockey(seats, true, 1);
  solo.resume(0);
  expect(solo.move("cpu", 0, { x: 0, y: 0 })).toBe(false);
  const puckPath: AirHockeyState["puck"][] = [];
  for (let now = 20; now <= 2_500 && !solo.frame.score[1]; now += 20) {
    solo.advance(now);
    puckPath.push(solo.frame.puck);
  }
  expect(puckPath.some(({ x, y }) => Math.abs(x) > 0.035 && y > 0.2)).toBe(
    true,
  );
  expect(solo.frame.score).toEqual([0, 1]);

  const openingShot = new RoomAirHockey(seats, true, 1);
  openingShot.resume(0);
  expect(openingShot.move("human", 0, { x: 0.025, y: 0.087 })).toBe(true);
  for (let now = 20; now <= 500 && !openingShot.frame.score[0]; now += 20)
    openingShot.advance(now);
  expect(openingShot.frame.score).toEqual([1, 0]);
});

it("resumes a CPU shot at the same point after a human reconnects", () => {
  const continuous = new RoomAirHockey(seats, true, 1);
  const paused = new RoomAirHockey(seats, true, 1);
  continuous.resume(0);
  paused.resume(0);
  for (let now = 20; now <= 900; now += 20) {
    continuous.advance(now);
    paused.advance(now);
  }
  expect(paused.frame.mallets[1].y).toBeGreaterThan(-0.6);

  const pauseMs = 3_000;
  paused.stop();
  paused.resume(900 + pauseMs);
  continuous.resume(900);
  for (let now = 920; now <= 1_900; now += 20) {
    continuous.advance(now);
    paused.advance(now + pauseMs);
    expect(paused.frame).toEqual(continuous.frame);
  }
  expect(paused.frame.score).toEqual([0, 1]);
});

describe("air hockey CPU levels", () => {
  /** Plays a level against a steady opponent and counts what it lets in. */
  function concede(level: "easy" | "medium" | "hard") {
    const cpu = new AirHockeyCpu(1, airHockeyCpuLevels[level]);
    const rival = new AirHockeyCpu(0, airHockeyCpuLevels.medium);
    let conceded = 0;
    let scored = 0;
    for (let game = 0; game < 24; game++) {
      cpu.reset();
      rival.reset();
      let state: AirHockeyState = {
        ...createAirHockey(),
        // A spread of openings, some to each side.
        velocity: { x: ((game % 7) - 3) * 0.32, y: game % 2 ? 0.5 : -0.5 },
      };
      for (let tick = 0; tick < 60 * 40 && state.winner === null; tick++) {
        const rally = state.rally;
        state = stepAirHockey(state, [rival.move(state), cpu.move(state)], 0);
        if (state.rally !== rally) {
          cpu.reset();
          rival.reset();
        }
      }
      conceded += state.score[0];
      scored += state.score[1];
    }
    return conceded / Math.max(1, conceded + scored);
  }

  it("concedes less at each step from easy to hard, and hard still concedes", () => {
    const easy = concede("easy");
    const medium = concede("medium");
    const hard = concede("hard");
    expect(easy).toBeGreaterThan(medium);
    expect(medium).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(0.05);
  });
});
