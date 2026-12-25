import {
  type AirHockeyFrame,
  airHockeyTable,
  createAirHockey,
  stepAirHockey,
  type Vector2,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { AirHockeyUpdates } from "./airHockeyUpdates";
import { Rink } from "./scenes/rink";

const step = 1 / 60;
const frameOf = (state: ReturnType<typeof createAirHockey>): AirHockeyFrame => {
  const { cornerStallTicks: _, ...frame } = state;
  return frame;
};

describe("air hockey updates", () => {
  it("ignores late frames and lets a room update repeat a tick", () => {
    const initial = frameOf(createAirHockey());
    const updates = new AirHockeyUpdates(initial);
    updates.publish({ ...initial, tick: 6 });
    updates.publish({ ...initial, tick: 3 });
    expect(updates.latest.tick).toBe(6);
    updates.refresh({ ...initial, tick: 6, score: [0, 1], serveTicks: 60 });
    expect(updates.latest.score).toEqual([0, 1]);
  });
});

describe("the predicted rink", () => {
  it("moves your mallet and the puck it hits before the server replies", () => {
    const rink = new Rink();
    const start = { ...createAirHockey(), puck: { x: 0, y: 0.45 } };
    rink.receive(frameOf(start), 0, 0);
    const target: Vector2 = { x: 0, y: 0.2 };
    let struck = 0;
    rink.onKnock = (kind, _force, _at, seat) => {
      if (kind === "mallet" && seat === 0) struck++;
    };
    for (let i = 0; i < 6; i++) rink.advance(step, 0, target, i * 16);
    expect(struck).toBeGreaterThan(0);
    expect(rink.state.velocity.y).toBeLessThan(-1);
    // A frame from before the hit must not drag the puck back.
    const puck = rink.state.puck;
    rink.receive({ ...frameOf(start), tick: 4 }, 0, 6 * 16);
    expect(rink.state.puck).toEqual(puck);
  });

  it("matches the server exactly when nothing is in dispute", () => {
    const rink = new Rink();
    let server = {
      ...createAirHockey(),
      puck: { x: 0.1, y: -0.2 },
      velocity: { x: 1.6, y: 0.9 },
    };
    rink.receive(frameOf(server), 0, 0);
    for (let i = 0; i < 30; i++) {
      server = stepAirHockey(server, server.mallets);
      rink.advance(step + 1e-9, 0, undefined, i * 16);
    }
    expect(rink.state.puck.x).toBeCloseTo(server.puck.x, 6);
    expect(rink.state.puck.y).toBeCloseTo(server.puck.y, 6);
  });

  it("eases a small correction and never scores by itself", () => {
    const rink = new Rink();
    const start = createAirHockey();
    rink.receive(frameOf(start), 0, 0);
    rink.receive({ ...frameOf(start), tick: 2, puck: { x: 0.05, y: 0 } }, 0, 9);
    expect(rink.state.puck.x + rink.drift.x).toBeCloseTo(0, 6);
    rink.advance(step, 0, undefined, 20);
    expect(Math.abs(rink.drift.x)).toBeLessThan(0.05);

    const { length } = airHockeyTable;
    rink.receive(
      {
        ...frameOf(start),
        tick: 4,
        puck: { x: 0, y: length / 2 - 0.01 },
        velocity: { x: 0, y: 3 },
        mallets: [{ x: 0.4, y: 0.7 }, start.mallets[1]],
      },
      0,
      200,
      false,
    );
    for (let i = 0; i < 20; i++) rink.advance(step, 0, undefined, 200 + i * 16);
    expect(rink.state.score).toEqual([0, 0]);
    expect(rink.state.rally).toBe(0);
  });
});
