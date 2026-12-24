import { airHockeyStepsPerSecond } from "@tabletop-arcade/shared";
import { expect, it } from "vitest";
import { RoomAirHockey } from "./air-hockey";

it("keeps the puck at center before the CPU's opening serve", () => {
  const game = new RoomAirHockey(
    [
      { id: "one", nickname: "Mina" },
      { id: "two", nickname: "Alex" },
    ],
    false,
    1,
  );
  expect(game.frame.serveTicks).toBe(3 * airHockeyStepsPerSecond);
  for (let time = 0; time <= 2900; time += 50) game.advance(time);
  expect(game.frame.puck).toEqual({ x: 0, y: 0 });
  expect(game.frame.serveTicks).toBeGreaterThan(0);
  game.advance(3000);
  game.advance(3050);
  expect(game.frame.serveTicks).toBe(0);
});
