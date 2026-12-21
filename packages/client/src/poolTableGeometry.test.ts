import { type PoolVector, poolTable } from "@tabletop-arcade/shared";
import { Mesh, Raycaster, ShapeGeometry, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import {
  poolPocketCaps,
  poolRailWidth,
  poolTableShapes,
} from "./poolTableGeometry";

const { length, width, pockets } = poolTable;
const rail = new Mesh(new ShapeGeometry(poolTableShapes.rail, 16));
const cloth = new Mesh(new ShapeGeometry(poolTableShapes.cloth, 16));
const cabinet = new Mesh(new ShapeGeometry(poolTableShapes.cabinet, 16));
const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1));

function covers(mesh: Mesh, point: PoolVector) {
  ray.ray.origin.set(point.x, point.y, 1);
  return ray.intersectObject(mesh).length > 0;
}

describe("pool table pocket openings", () => {
  it.each(pockets)("encloses $id without covering the ball path", (pocket) => {
    const { center, captureRadius } = pocket;
    const x = Math.sign(length / 2 - center.x);
    const y = Math.sign(width / 2 - center.y);
    const scale = Math.hypot(x, y);
    const onApproach = (distance: number) => ({
      x: center.x + (x * distance) / scale,
      y: center.y + (y * distance) / scale,
    });

    expect(covers(rail, center)).toBe(false);
    expect(covers(cabinet, center)).toBe(false);
    expect(covers(cloth, onApproach(captureRadius - 0.005))).toBe(false);
    expect(covers(cabinet, onApproach(captureRadius - 0.005))).toBe(false);
    expect(covers(cloth, onApproach(captureRadius + 0.005))).toBe(true);
    expect(covers(rail, onApproach(captureRadius + 0.005))).toBe(false);

    const housingBack = onApproach(-(poolRailWidth - 0.015));
    expect(covers(rail, housingBack)).toBe(true);
    expect(covers(cabinet, housingBack)).toBe(true);
    expect(covers(cloth, housingBack)).toBe(false);
  });

  it.each(poolPocketCaps)(
    "$id casting rests on the rail outside the lip",
    ({ id, cap: shape }) => {
      const pocket = pockets.find((pocket) => pocket.id === id);
      if (!pocket) throw new Error(`Missing pocket ${id}`);
      const { center, captureRadius } = pocket;
      const x = Math.sign(center.x - length / 2);
      const y = Math.sign(center.y - width / 2);
      const scale = Math.hypot(x, y);
      const radius = captureRadius + poolTable.ballRadius + 0.018;
      const outside = {
        x: center.x + (x * radius) / scale,
        y: center.y + (y * radius) / scale,
      };
      const opposite = {
        x: center.x - (x * radius) / scale,
        y: center.y - (y * radius) / scale,
      };
      const cap = new Mesh(new ShapeGeometry(shape, 20));
      expect(covers(cap, center)).toBe(false);
      expect(covers(cap, opposite)).toBe(false);
      expect(covers(cap, outside)).toBe(true);
      expect(covers(rail, outside)).toBe(true);
    },
  );
});
