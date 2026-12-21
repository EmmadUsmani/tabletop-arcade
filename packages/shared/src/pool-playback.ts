import { z } from "zod";
import {
  type PoolBall,
  type PoolOrientation,
  type PoolShot,
  poolIdentityOrientation,
  poolStepSeconds,
} from "./pool-physics";
import { type PoolState, playPoolShot, poolMaxShotSteps } from "./pool-rules";

// Quantize wire positions to tenths of a millimeter.
const coordinatesPerMeter = 10_000;
const orientationScale = 10_000;
const ballCount = 16;
const component = z.int().min(-orientationScale).max(orientationScale);
const rotation = z
  .tuple([component, component, component, component])
  .readonly();

const poolFrameSchema = z
  .array(z.tuple([z.int(), z.int(), rotation.optional()]).readonly().nullable())
  .length(ballCount)
  .readonly();

export const poolPlaybackSchema = z
  .strictObject({
    frames: z
      .array(poolFrameSchema)
      .min(2)
      .max(1 + poolMaxShotSteps)
      .readonly(),
    durationMs: z.int().positive(),
    // These deadlines use the monotonic server clock from heartbeat replies.
    cameraSettlesAt: z.int().nonnegative(),
    startsAt: z.int().nonnegative(),
  })
  .refine(({ cameraSettlesAt, startsAt }) => cameraSettlesAt <= startsAt);

export type PoolPlayback = z.infer<typeof poolPlaybackSchema>;
type PoolFrame = z.infer<typeof poolFrameSchema>;

function poolFrame(balls: readonly PoolBall[]): PoolFrame {
  const poses: PoolFrame[number][] = Array(ballCount).fill(null);
  for (const { number, position, orientation } of balls) {
    const coordinates: [number, number] = [
      Math.round(position.x * coordinatesPerMeter),
      Math.round(position.y * coordinatesPerMeter),
    ];
    poses[number] = orientation
      ? [
          ...coordinates,
          [
            Math.round(orientation.x * orientationScale),
            Math.round(orientation.y * orientationScale),
            Math.round(orientation.z * orientationScale),
            Math.round(orientation.w * orientationScale),
          ],
        ]
      : coordinates;
  }
  return poses;
}

/** Records each physics step, including the layout before rule changes. */
export function recordPoolShot(
  state: PoolState,
  playerId: string,
  shot: PoolShot,
  fastMotion: boolean,
) {
  const frames = [poolFrame(state.balls)];
  const next = playPoolShot(state, playerId, shot, (_, balls) =>
    frames.push(poolFrame(balls)),
  );
  if (!next) return null;

  const physicsMs = (frames.length - 1) * poolStepSeconds * 1000;
  const durationMs = Math.max(250, Math.ceil(physicsMs / (fastMotion ? 2 : 1)));
  return { state: next, frames, durationMs };
}

function normalizeRotation(
  x: number,
  y: number,
  z: number,
  w: number,
): PoolOrientation {
  const length = Math.hypot(x, y, z, w);
  return length === 0
    ? poolIdentityOrientation
    : { x: x / length, y: y / length, z: z / length, w: w / length };
}

function decodeRotation(encoded?: z.infer<typeof rotation>): PoolOrientation {
  return encoded ? normalizeRotation(...encoded) : poolIdentityOrientation;
}

function interpolateRotation(
  a: PoolOrientation,
  b: PoolOrientation,
  fraction: number,
) {
  const dot = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w;
  let start = 1 - fraction;
  let end = fraction;
  if (dot > -1 && dot < 0.9995) {
    // Preserve the recorded sign. A full-power cue can turn by more than
    // half a revolution in one step, so the shortest arc would reverse it.
    const angle = Math.acos(dot);
    const divisor = Math.sin(angle);
    start = Math.sin(start * angle) / divisor;
    end = Math.sin(end * angle) / divisor;
  }
  return normalizeRotation(
    a.x * start + b.x * end,
    a.y * start + b.y * end,
    a.z * start + b.z * end,
    a.w * start + b.w * end,
  );
}

/** Samples between the same two server frames for every ball at this instant. */
export function samplePoolPlayback(
  playback: Pick<PoolPlayback, "frames" | "durationMs">,
  elapsedMs: number,
) {
  const { frames, durationMs } = playback;
  const last = frames.length - 1;
  const cursor = Math.min(1, Math.max(0, elapsedMs / durationMs)) * last;
  const index = Math.floor(cursor);
  const fraction = cursor - index;
  const before = frames[index];
  const after = frames[index + 1];
  return (number: number) => {
    const start = before?.[number];
    if (!start) return null;
    const end = after?.[number] ?? start;
    const orientation = decodeRotation(start[2]);
    return {
      x: (start[0] + (end[0] - start[0]) * fraction) / coordinatesPerMeter,
      y: (start[1] + (end[1] - start[1]) * fraction) / coordinatesPerMeter,
      orientation:
        end[2] === start[2] || fraction === 0
          ? orientation
          : interpolateRotation(orientation, decodeRotation(end[2]), fraction),
    };
  };
}
