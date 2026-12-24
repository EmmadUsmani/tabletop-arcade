import { airHockeyTable } from "@tabletop-arcade/shared";
import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  airHockeyGoalDepth,
  airHockeyRailWidth,
  positionAirHockeyCamera,
} from "./airHockeyCamera";

describe("air hockey camera", () => {
  const width = airHockeyTable.width / 2 + airHockeyRailWidth;
  const length = airHockeyTable.length / 2 + airHockeyGoalDepth;

  it.each([0.45, 0.63, 1.6, 4.5])(
    "keeps both goals visible and the local goal on the left at %s",
    (aspect) => {
      const camera = new PerspectiveCamera(45, aspect, 0.1, 30);
      for (const seat of [0, 1] as const) {
        const side = seat === 0 ? 1 : -1;
        for (const flight of [0, 0.25, 0.5, 0.75, 1]) {
          positionAirHockeyCamera(camera, seat, aspect, flight);
          expect(
            new Vector3(0, 0, length * side).project(camera).x,
          ).toBeLessThan(0);
          expect(
            new Vector3(width * side, 0, 0).project(camera).y,
          ).toBeLessThan(0);
          for (const z of [-length, length])
            for (const x of [-width, width]) {
              const corner = new Vector3(x, 0.053, z).project(camera);
              expect(Math.abs(corner.x)).toBeLessThan(1);
              expect(Math.abs(corner.y)).toBeLessThan(1);
            }
        }
      }
    },
  );
});
