import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  atSeat,
  dealerPosition,
  discardPosition,
  positionBlackjackCamera,
  seatAngles,
  seatPosition,
  shoePosition,
  stackPosition,
  trayPosition,
  wagerPosition,
} from "./blackjackLayout";
import { feltRadius, tableScale } from "./homeTableMotion";

const stations = seatAngles.map((angle) => ({
  center: seatPosition(angle),
  stack: atSeat(stackPosition, angle),
  wager: atSeat(wagerPosition(0, 1), angle),
}));

describe("blackjack table layout", () => {
  it("gives every pair of seats at least 1.5 units of space", () => {
    const centers = stations.map(({ center }) => new Vector3(...center));
    for (const [index, center] of centers.entries()) {
      for (const other of centers.slice(index + 1)) {
        expect(center.distanceTo(other)).toBeGreaterThan(1.5);
      }
    }
  });

  it("fits the betting spots, chip stacks and dealer equipment inside the rail", () => {
    const fixtures = [
      ...stations.flatMap(({ stack, wager }) => [
        { point: stack, radius: 0.34 },
        { point: wager, radius: 0.32 },
      ]),
      { point: shoePosition, radius: 0.43 },
      { point: trayPosition, radius: 0.53 },
      { point: discardPosition, radius: 0.41 },
    ];
    for (const {
      point: [x, , z],
      radius,
    } of fixtures) {
      for (let angle = 0; angle < 2 * Math.PI; angle += Math.PI / 8) {
        expect(
          Math.hypot(
            (x + radius * Math.cos(angle)) / tableScale.x,
            (z + radius * Math.sin(angle)) / tableScale.z,
          ),
        ).toBeLessThan(feltRadius - 0.1);
      }
    }
  });

  it.each([
    [1440, 900],
    [390, 700],
    [568, 320],
  ])("frames each station from every seat at %sx%s", (width, height) => {
    const camera = new PerspectiveCamera();
    const points = stations.flatMap(({ center, stack, wager }) => [
      center,
      stack,
      wager,
    ]);
    for (const angle of seatAngles) {
      positionBlackjackCamera(camera, angle, width, height);
      camera.updateMatrixWorld();
      for (const point of [...points, dealerPosition, shoePosition]) {
        const position = new Vector3(...point).project(camera);
        expect(Math.abs(position.x)).toBeLessThan(0.82);
        expect(Math.abs(position.y)).toBeLessThan(0.82);
      }
    }
  });
});
