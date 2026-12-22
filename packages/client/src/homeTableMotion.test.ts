import { describe, expect, it } from "vitest";
import {
  cardLength,
  cardWidth,
  chipRadius,
  chipRestHeight,
  chipStackSpacing,
  dragVelocity,
  feltRadius,
  homeChipSupport,
  homeChipsAbove,
  keepOnFelt,
  slideOnFelt,
  stopped,
  tableScale,
} from "./homeTableMotion";

describe("home table movement", () => {
  it("keeps the full footprint of an angled card or chip inside the rail", () => {
    const farCorner = { x: 20, z: 15 };
    const center = { x: 1, z: 0 };
    const cardRadius = Math.hypot(cardWidth / 2, cardLength / 2);

    for (const radius of [cardRadius, chipRadius]) {
      expect(keepOnFelt(center, radius)).toBe(center);
      const bounded = keepOnFelt(farCorner, radius);
      expect(bounded.x / bounded.z).toBeCloseTo(farCorner.x / farCorner.z);

      for (let angle = 0; angle < Math.PI * 2; angle += 0.1) {
        const x = bounded.x + radius * Math.cos(angle);
        const z = bounded.z + radius * Math.sin(angle);
        expect(Math.hypot(x / tableScale.x, z / tableScale.z)).toBeLessThan(
          feltRadius,
        );
      }
    }
  });

  it("caps quick releases and slows the piece to a stop", () => {
    const velocity = dragVelocity(stopped, { x: 4, z: 3 }, 0.02);
    expect(Math.hypot(velocity.x, velocity.z)).toBeCloseTo(6);
    expect(dragVelocity(stopped, stopped, 0)).toEqual(stopped);

    const halfway = slideOnFelt(stopped, velocity, chipRadius, 0.2);
    const settled = slideOnFelt(
      halfway.position,
      halfway.velocity,
      chipRadius,
      1,
    );
    const uninterrupted = slideOnFelt(stopped, velocity, chipRadius, 1.2);
    expect(halfway.position.x).toBeGreaterThan(0);
    expect(settled.position.x).toBeGreaterThan(halfway.position.x);
    expect(settled.position.x).toBeCloseTo(uninterrupted.position.x);
    expect(settled.position.z).toBeCloseTo(uninterrupted.position.z);
    expect(settled.velocity).toBe(stopped);
  });

  it("clears momentum when a piece reaches the rail", () => {
    const edge = keepOnFelt({ x: 10, z: 0 }, chipRadius);
    const slide = slideOnFelt(edge, { x: 5, z: 0 }, chipRadius, 0.1);
    expect(slide.position.x).toBeCloseTo(edge.x);
    expect(slide.velocity).toBe(stopped);
  });
});

describe("home chip stacks", () => {
  const bottom = { x: 0, z: 0, y: chipRestHeight };
  const middle = { ...bottom, y: bottom.y + chipStackSpacing };
  const top = { ...middle, y: middle.y + chipStackSpacing };
  const loose = { ...top, x: chipRadius * 2 };
  const chips = [middle, loose, bottom, top];

  it("finds the highest chip under a nearby drop", () => {
    expect(homeChipSupport({ x: 0.13, z: 0 }, chips)).toBe(top);
    expect(homeChipSupport({ x: -1, z: 0 }, chips)).toBeUndefined();
  });

  it("spills only the chips directly above the one pulled away", () => {
    expect(homeChipsAbove(bottom, chips)).toEqual([middle, top]);
    expect(homeChipsAbove(middle, chips)).toEqual([top]);
    expect(homeChipsAbove(top, chips)).toEqual([]);
  });
});
