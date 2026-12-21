import { createAirHockey } from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { AirHockeyUpdates } from "./airHockeyUpdates";

describe("Air hockey snapshot smoothing", () => {
  it("smooths over the puck and both mallets at the server's frame cadence", () => {
    const initial = createAirHockey();
    const updates = new AirHockeyUpdates(initial);
    const next = {
      ...initial,
      tick: 3,
      puck: { x: 0.2, y: -0.3 },
      mallets: [
        { ...initial.mallets[0], x: 0.2 },
        { ...initial.mallets[1], x: -0.4 },
      ] as const,
    };
    updates.publish(next, 100);
    expect(updates.sample(100).puck).toEqual(initial.puck);
    const halfway = updates.sample(125);
    expect(halfway.puck).toEqual({ x: 0.1, y: -0.15 });
    expect(halfway.mallets.map(({ x }) => x)).toEqual([0.1, -0.2]);
    expect(updates.sample(500).puck).toEqual(next.puck);
  });

  it("moves smoothly through irregular arrivals and resets immediately for a new serve", () => {
    const initial = createAirHockey();
    const updates = new AirHockeyUpdates(initial);
    updates.publish({ ...initial, tick: 3, puck: { x: 0, y: 0.3 } }, 100);
    const before = updates.sample(125);
    updates.publish({ ...initial, tick: 6, puck: { x: 0, y: 0.5 } }, 125);
    expect(updates.sample(125)).toEqual(before);
    updates.publish({ ...initial, tick: 3 }, 136);
    expect(updates.latest.tick).toBe(6);
    updates.refresh({
      ...initial,
      tick: 9,
      score: [0, 1],
      lastGoal: 1,
      serveTicks: 60,
    });
    expect(updates.sample(140).puck).toEqual(initial.puck);
    expect(updates.latest.score).toEqual([0, 1]);
  });
});
