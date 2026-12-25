import { type PoolPlayback, poolTable } from "@tabletop-arcade/shared";

export type Knock = {
  /** Milliseconds from the start of the shot. */
  at: number;
  kind: "ball" | "cushion" | "pocket";
  ball: number;
  /** Roughly 0 to 1. */
  force: number;
  x: number;
  y: number;
};

const unit = 10_000;
const { ballRadius, length, width } = poolTable;

/**
 * Finds what hit what by reading the recorded motion: two touching balls that
 * change speed together clicked, a ball that turns at the edge met a cushion,
 * and a ball that disappears went down.
 */
export function readKnocks({
  frames,
  durationMs,
}: Pick<PoolPlayback, "frames" | "durationMs">): Knock[] {
  const knocks: Knock[] = [];
  const steps = frames.length - 1;
  const stepMs = durationMs / steps;
  const speeds = new Map<number, [number, number]>();
  for (let step = 1; step <= steps; step++) {
    const before = frames[step - 1];
    const after = frames[step];
    if (!before || !after) continue;
    const jolted: { ball: number; x: number; y: number; force: number }[] = [];
    for (let ball = 0; ball < 16; ball++) {
      const a = before[ball];
      const b = after[ball];
      if (!a) continue;
      if (!b) {
        knocks.push({
          at: step * stepMs,
          kind: "pocket",
          ball,
          force: 1,
          x: a[0] / unit,
          y: a[1] / unit,
        });
        speeds.delete(ball);
        continue;
      }
      const vx = ((b[0] - a[0]) / unit) * 120;
      const vy = ((b[1] - a[1]) / unit) * 120;
      const [ox, oy] = speeds.get(ball) ?? [0, 0];
      speeds.set(ball, [vx, vy]);
      const jolt = Math.hypot(vx - ox, vy - oy);
      if (jolt > 0.12 && !(step === 1 && ball === 0))
        jolted.push({ ball, x: b[0] / unit, y: b[1] / unit, force: jolt });
    }
    const paired = new Set<number>();
    for (const [index, one] of jolted.entries())
      for (const two of jolted.slice(index + 1)) {
        if (paired.has(one.ball) && paired.has(two.ball)) continue;
        if (Math.hypot(one.x - two.x, one.y - two.y) > ballRadius * 2 + 0.05)
          continue;
        paired.add(one.ball).add(two.ball);
        knocks.push({
          at: (step - 0.5) * stepMs,
          kind: "ball",
          ball: two.ball,
          force: Math.min(1, Math.max(one.force, two.force) / 4),
          x: (one.x + two.x) / 2,
          y: (one.y + two.y) / 2,
        });
      }
    for (const one of jolted) {
      if (paired.has(one.ball) || one.force < 0.2) continue;
      const edge = Math.min(one.x, length - one.x, one.y, width - one.y);
      if (edge < ballRadius + 0.06)
        knocks.push({
          at: (step - 0.5) * stepMs,
          kind: "cushion",
          ball: one.ball,
          force: Math.min(1, one.force / 5),
          x: one.x,
          y: one.y,
        });
    }
  }
  return knocks;
}
