import { describe, expect, it } from "vitest";
import { createPoolBall, poolIdentityOrientation } from "./pool-physics";
import {
  poolPlaybackSchema,
  recordPoolShot,
  samplePoolPlayback,
} from "./pool-playback";
import { createPoolGame, playPoolShot } from "./pool-rules";

const shot = {
  direction: { x: -1, y: 0 },
  power: 0.1,
  tipOffset: { x: 0, y: 0 },
};

describe("Pool playback", () => {
  it("interpolates server positions and holds the physical layout until the rules take effect", () => {
    const state = createPoolGame(["Rae", "Lee"], () => 0.5);
    const recorded = recordPoolShot(state, "Rae", shot, false);
    if (!recorded) throw new Error("Expected a recorded shot");
    const playback = poolPlaybackSchema.parse({
      frames: recorded.frames,
      durationMs: recorded.durationMs,
      cameraSettlesAt: 650,
      startsAt: 1150,
    });
    const first = samplePoolPlayback(playback, 0)(0);
    expect(samplePoolPlayback(playback, -500)(0)).toEqual(first);
    expect(first).toEqual({
      ...state.balls[0]?.position,
      orientation: poolIdentityOrientation,
    });
    const frameMs = playback.durationMs / (playback.frames.length - 1);
    const second = samplePoolPlayback(playback, frameMs)(0);
    const between = samplePoolPlayback(playback, frameMs / 2)(0);
    expect(second?.x).toBeLessThan(first?.x ?? 0);
    expect(between?.x).toBeCloseTo(
      ((first?.x ?? 0) + (second?.x ?? 0)) / 2,
      10,
    );
    const last = samplePoolPlayback(playback, playback.durationMs);
    expect(last(0)).not.toBeNull();
    expect(recorded.state.balls.some(({ number }) => number === 0)).toBe(false);
    expect(recorded.state).toEqual(playPoolShot(state, "Rae", shot));

    const fast = recordPoolShot(state, "Rae", shot, true);
    expect(fast?.durationMs).toBe(Math.ceil(playback.durationMs / 2));
    expect(fast?.frames).toEqual(playback.frames);
    expect(fast?.state).toEqual(recorded.state);
  });

  it("keeps the direction of rotations that exceed half a turn in a physics step", () => {
    const state = createPoolGame(["Rae", "Lee"], () => 0.5);
    const recorded = recordPoolShot(
      state,
      "Rae",
      { direction: { x: 1, y: 0 }, power: 1, tipOffset: { x: 0, y: -1 } },
      false,
    );
    if (!recorded) throw new Error("Expected a recorded shot");
    const playback = poolPlaybackSchema.parse({
      frames: recorded.frames,
      durationMs: recorded.durationMs,
      cameraSettlesAt: 650,
      startsAt: 1150,
    });
    const frameMs = playback.durationMs / (playback.frames.length - 1);
    const end = samplePoolPlayback(playback, frameMs)(0)?.orientation;
    const middle = samplePoolPlayback(playback, frameMs / 2)(0)?.orientation;
    if (!end || !middle) throw new Error("Expected both cue poses");
    expect(end.w).toBeLessThan(0);
    const halfAngle = Math.acos(end.w) / 2;
    expect(middle.y).toBeCloseTo(-Math.sin(halfAngle), 6);
    expect(middle.w).toBeCloseTo(Math.cos(halfAngle), 6);

    const final = samplePoolPlayback(playback, playback.durationMs);
    for (const { number, orientation } of recorded.state.balls) {
      const pose = final(number)?.orientation;
      if (!pose) throw new Error(`Missing replay pose for ball ${number}`);
      const expected = orientation ?? poolIdentityOrientation;
      expect(pose.x).toBeCloseTo(expected.x, 4);
      expect(pose.y).toBeCloseTo(expected.y, 4);
      expect(pose.z).toBeCloseTo(expected.z, 4);
      expect(pose.w).toBeCloseTo(expected.w, 4);
    }
  });

  it("removes a scratched cue ball from the remainder of the recorded shot", () => {
    const state = createPoolGame(["Rae", "Lee"], () => 0.5);
    const recorded = recordPoolShot(
      {
        ...state,
        balls: [
          createPoolBall(0, { x: 0.21, y: 0.21 }),
          ...state.balls.slice(1),
        ],
      },
      "Rae",
      { ...shot, direction: { x: -1, y: -1 }, power: 0.3 },
      false,
    );
    if (!recorded) throw new Error("Expected a recorded shot");
    expect(recorded.state.lastShot?.pocketed).toEqual([0]);
    expect(recorded.frames[0]?.[0]).not.toBeNull();
    expect(samplePoolPlayback(recorded, recorded.durationMs)(0)).toBeNull();
    expect(samplePoolPlayback(recorded, recorded.durationMs)(1)).not.toBeNull();
  });
});
