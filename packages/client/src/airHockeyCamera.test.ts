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
    "fits the overhead rink at aspect %s and keeps each player's end closest",
    (aspect) => {
      const camera = new PerspectiveCamera(45, aspect, 0.1, 12);
      for (const seat of [0, 1] as const) {
        positionAirHockeyCamera(camera, seat, aspect, 1);
        camera.updateMatrixWorld();
        for (const x of [-width, width]) {
          for (const z of [-length, length]) {
            const corner = new Vector3(x, 0.053, z).project(camera);
            expect(Math.abs(corner.x)).toBeLessThan(0.86);
            expect(Math.abs(corner.y)).toBeLessThan(0.86);
            expect(corner.z).toBeLessThan(1);
          }
        }
        const side = seat === 0 ? 1 : -1;
        expect(new Vector3(0, 0, side * length).project(camera).y).toBeLessThan(
          0,
        );
        expect(
          new Vector3(side * width, 0, 0).project(camera).x,
        ).toBeGreaterThan(0);
      }
    },
  );

  it("raises the camera around the rink without rolling through either seat", () => {
    const camera = new PerspectiveCamera();
    const side = -1;
    function samplePose(progress: number) {
      positionAirHockeyCamera(camera, 1, 1.6, progress);
      camera.updateMatrixWorld();
      expect(new Vector3(0, 0, side * length).project(camera).y).toBeLessThan(
        new Vector3(0, 0, -side * length).project(camera).y,
      );
      expect(new Vector3(side * width, 0, 0).project(camera).x).toBeGreaterThan(
        0,
      );
      return camera.position.clone();
    }
    const first = samplePose(0);
    const middle = samplePose(0.5);
    const overhead = samplePose(1);
    expect(first.y).toBeCloseTo(0.92);
    expect(first.z).toBeCloseTo(-1.945);
    expect(middle.y).toBeGreaterThan(first.y);
    expect(middle.z).toBeGreaterThan(first.z);
    expect(overhead.y).toBeGreaterThan(middle.y);
    expect(overhead.z).toBeCloseTo(0);
  });
});

it("mirrors the sideline for both seats, keeping the local goal on the left throughout the flight", () => {
  const camera = new PerspectiveCamera();
  for (const seat of [0, 1] as const) {
    const side = seat === 0 ? 1 : -1;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      positionAirHockeyCamera(camera, seat, 1.6, t, true);
      camera.updateMatrixWorld();
      const goal = new Vector3(
        0,
        0,
        (side * airHockeyTable.length) / 2,
      ).project(camera);
      expect(goal.x).toBeLessThan(-0.65);
      expect(goal.y).toBeCloseTo(0);
      for (const x of [-0.62, 0.62]) {
        const corner = new Vector3(x, 0.04, side * 1.05).project(camera);
        expect(Math.abs(corner.x)).toBeLessThan(1);
        expect(Math.abs(corner.y)).toBeLessThan(0.9);
      }
    }
  }
});
