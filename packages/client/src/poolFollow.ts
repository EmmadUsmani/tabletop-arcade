import {
  type PoolPlayback,
  type PoolVector,
  samplePoolPlayback,
} from "@tabletop-arcade/shared";

type Frame = PoolPlayback["frames"][number];
type Track = { ball: number; frame: number; direction: PoolVector };
export type PoolFollowPose = { point: PoolVector; direction: PoolVector };

function movement(
  before: Frame | undefined,
  after: Frame | undefined,
  ball: number,
) {
  const from = before?.[ball];
  const to = after?.[ball];
  return from && to ? { x: to[0] - from[0], y: to[1] - from[1] } : null;
}

const speedSquared = (step: PoolVector | null) =>
  step ? step.x ** 2 + step.y ** 2 : 0;

function normalized(motion: PoolVector | null) {
  const speed = motion && Math.hypot(motion.x, motion.y);
  return speed ? { x: motion.x / speed, y: motion.y / speed } : undefined;
}

export function poolReplayDirection({ frames }: PoolPlayback) {
  return normalized(movement(frames[0], frames[1], 0)) ?? { x: 1, y: 0 };
}

export function buildPoolFollow(
  playback: PoolPlayback,
  firstContact: number | null,
) {
  const { frames, durationMs } = playback;
  const last = frames.length - 1;
  let firstHit = firstContact;
  let track: Track = {
    ball: 0,
    frame: 0,
    direction: poolReplayDirection(playback),
  };
  const tracks = [track];

  for (const [frame, after] of frames.entries()) {
    const before = frames[frame - 1];
    if (!before) continue;
    const hit = firstHit === null ? null : movement(before, after, firstHit);
    const hitDirection = normalized(hit);
    if (hitDirection && firstHit !== null) {
      track = { ball: firstHit, frame, direction: hitDirection };
      firstHit = null;
    } else {
      let ball = track.ball;
      let motion = movement(before, after, ball);
      // Ignore movement under 0.2 mm per frame so a ball that has nearly
      // settled yields to one that can still be seen rolling.
      if (speedSquared(motion) < 4) {
        let fastest = 4;
        for (let candidate = 0; candidate < after.length; candidate++) {
          const step = movement(before, after, candidate);
          const speed = speedSquared(step);
          if (speed < fastest) continue;
          fastest = speed;
          ball = candidate;
          motion = step;
        }
      }
      if (after[ball])
        track = {
          ball,
          frame,
          direction:
            speedSquared(motion) >= 4
              ? (normalized(motion) ?? track.direction)
              : track.direction,
        };
    }
    tracks.push(track);
  }

  return (elapsedMs: number): PoolFollowPose | undefined => {
    const frame = Math.floor(
      Math.min(1, Math.max(0, elapsedMs / durationMs)) * last,
    );
    const track = tracks[frame];
    if (!track) return;
    const { ball, direction, frame: trackedFrame } = track;
    const point = samplePoolPlayback(
      playback,
      trackedFrame === frame ? elapsedMs : (trackedFrame / last) * durationMs,
    )(ball);
    if (point) return { point, direction };
  };
}
