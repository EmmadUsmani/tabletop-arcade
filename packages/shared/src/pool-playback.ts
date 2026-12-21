import { z } from "zod";
import { type PoolBall, type PoolShot, poolStepSeconds } from "./pool-physics";
import { type PoolState, playPoolShot, poolMaxShotSteps } from "./pool-rules";

const stepsPerFrame = 2;
// Quantize wire positions to tenths of a millimeter.
const coordinatesPerMeter = 10_000;
const ballCount = 16;

const poolFrameSchema = z
  .array(z.tuple([z.int(), z.int()]).readonly().nullable())
  .length(ballCount)
  .readonly();

export const poolPlaybackSchema = z.strictObject({
  frames: z
    .array(poolFrameSchema)
    .min(2)
    .max(1 + Math.ceil(poolMaxShotSteps / stepsPerFrame))
    .readonly(),
  durationMs: z.int().positive(),
  elapsedMs: z.int().nonnegative(),
});

export type PoolPlayback = z.infer<typeof poolPlaybackSchema>;
type PoolFrame = z.infer<typeof poolFrameSchema>;

function poolFrame(balls: readonly PoolBall[]): PoolFrame {
  const positions: PoolFrame[number][] = Array(ballCount).fill(null);
  for (const { number, position } of balls) {
    positions[number] = [
      Math.round(position.x * coordinatesPerMeter),
      Math.round(position.y * coordinatesPerMeter),
    ];
  }
  return positions;
}

/** Records server physics at 60 Hz, including the layout before rule changes. */
export function recordPoolShot(
  state: PoolState,
  playerId: string,
  shot: PoolShot,
  fastMotion: boolean,
) {
  const frames = [poolFrame(state.balls)];
  const next = playPoolShot(state, playerId, shot, (step, balls, settled) => {
    if (settled || step % stepsPerFrame === 0) frames.push(poolFrame(balls));
  });
  if (!next) return null;

  const physicsMs =
    (frames.length - 1) * stepsPerFrame * poolStepSeconds * 1000;
  const durationMs = Math.max(250, Math.ceil(physicsMs / (fastMotion ? 2 : 1)));
  return { state: next, frames, durationMs };
}

/** Samples between the same two server frames for every ball at this instant. */
export function samplePoolPlayback(playback: PoolPlayback, elapsedMs: number) {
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
    return {
      x: (start[0] + (end[0] - start[0]) * fraction) / coordinatesPerMeter,
      y: (start[1] + (end[1] - start[1]) * fraction) / coordinatesPerMeter,
    };
  };
}
