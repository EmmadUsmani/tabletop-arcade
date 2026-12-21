import type { PoolPlayback } from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { buildPoolFollow, poolReplayDirection } from "./poolFollow";

function frames(
  ...steps: [cue: number | null, first: number | null, next: number | null][]
) {
  return steps.map(([cue, first, next]) =>
    Array.from({ length: 16 }, (_, ball) => {
      const x =
        ball === 0 ? cue : ball === 3 ? first : ball === 9 ? next : null;
      return x === null ? null : ([x, 5000] as const);
    }),
  );
}

describe("Pool follow camera", () => {
  it("tracks the cue, first contact and another rolling ball, then holds still", () => {
    const playback: PoolPlayback = {
      frames: frames(
        [4000, 6000, 8000],
        [4500, 6000, 8000],
        [4600, 6300, 8800],
        [null, 6600, 9000],
        [null, null, 9200],
        [null, null, 9200],
        [null, null, null],
      ),
      durationMs: 600,
      startsAt: 1150,
      cameraSettlesAt: 650,
    };
    const pose = buildPoolFollow(playback, 3);
    expect(pose(-500)?.point.x).toBeCloseTo(0.4);
    expect(pose(50)?.point.x).toBeCloseTo(0.425);
    expect(pose(200)?.point.x).toBeCloseTo(0.63);
    expect(pose(350)?.point.x).toBeCloseTo(0.66);
    expect(pose(400)?.point.x).toBeCloseTo(0.92);
    expect(pose(600)).toEqual(pose(500));
  });

  it("follows a miss in the shot's direction and keeps the heading after rest", () => {
    const playback: PoolPlayback = {
      frames: frames(
        [4000, 6000, null],
        [3700, 6000, null],
        [3700, 6000, null],
      ),
      durationMs: 200,
      startsAt: 1150,
      cameraSettlesAt: 650,
    };
    expect(poolReplayDirection(playback)).toEqual({ x: -1, y: 0 });
    expect(buildPoolFollow(playback, null)(200)).toMatchObject({
      point: { x: 0.37, y: 0.5 },
      direction: { x: -1, y: 0 },
    });
  });
});
