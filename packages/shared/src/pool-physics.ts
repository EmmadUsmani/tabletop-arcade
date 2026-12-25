import {
  along,
  circleContactTime,
  contactSpeedTolerance,
  difference,
  dot,
  magnitude,
  type Vector2,
} from "./physics-2d";

export type PoolVector = Vector2;

/** A unit quaternion in the table's right-handed coordinate system. */
export interface PoolOrientation {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly w: number;
}

export const poolIdentityOrientation: PoolOrientation = {
  x: 0,
  y: 0,
  z: 0,
  w: 1,
};

export interface PoolBall {
  readonly number: number;
  /** Center in meters, measured from the (0, 0) corner. */
  readonly position: PoolVector;
  /** Center velocity in meters per second. */
  readonly velocity: PoolVector;
  /** Angular velocity in radians per second, with z pointing up from the cloth. */
  readonly spin: PoolVector & { readonly z: number };
  /** The visible pose. New balls start at the identity. */
  readonly orientation?: PoolOrientation;
}

export interface PoolShot {
  readonly direction: PoolVector;
  /** Fraction of a full-power break, in (0, 1]. */
  readonly power: number;
  /** Offset in a unit disk. Positive x is cue-right and positive y is above center. */
  readonly tipOffset: PoolVector;
}

interface PoolCushion {
  readonly start: PoolVector;
  readonly end: PoolVector;
  readonly inward: PoolVector;
}

interface PoolPocket {
  readonly id: string;
  readonly center: PoolVector;
  readonly captureRadius: number;
}

/** A contact or capture, timed in seconds from the start of the step. */
export type PoolPhysicsEvent = { readonly time: number } & (
  | { readonly type: "ball-contact"; readonly balls: readonly [number, number] }
  | { readonly type: "cushion-contact"; readonly ball: number }
  | { readonly type: "off-table"; readonly ball: number }
  | {
      readonly type: "pocket";
      readonly ball: number;
      readonly pocket: string;
      readonly position: PoolVector;
    }
);

export interface PoolPhysicsStep {
  readonly balls: readonly PoolBall[];
  readonly events: readonly PoolPhysicsEvent[];
}

const length = 2.54;
const width = 1.27;
const ballRadius = 0.028575;
const center = length / 2;
const cornerGap = 0.095;
const sideGap = 0.089;

/** Cushion-to-cushion dimensions in meters. The x, y and spin z axes are right-handed. */
export const poolTable = {
  length,
  width,
  ballRadius,
  cushions: [
    ...[0, width].flatMap((y) => {
      const inward = { x: 0, y: y === 0 ? 1 : -1 };
      return [
        { start: { x: cornerGap, y }, end: { x: center - sideGap, y }, inward },
        {
          start: { x: center + sideGap, y },
          end: { x: length - cornerGap, y },
          inward,
        },
      ];
    }),
    ...[0, length].map((x) => ({
      start: { x, y: cornerGap },
      end: { x, y: width - cornerGap },
      inward: { x: x === 0 ? 1 : -1, y: 0 },
    })),
  ] as readonly PoolCushion[],
  pockets: [
    { id: "top-left", center: { x: 0, y: 0 }, captureRadius: 0.07 },
    { id: "top-side", center: { x: center, y: 0 }, captureRadius: 0.064 },
    { id: "top-right", center: { x: length, y: 0 }, captureRadius: 0.07 },
    { id: "bottom-left", center: { x: 0, y: width }, captureRadius: 0.07 },
    {
      id: "bottom-side",
      center: { x: center, y: width },
      captureRadius: 0.064,
    },
    {
      id: "bottom-right",
      center: { x: length, y: width },
      captureRadius: 0.07,
    },
  ] as readonly PoolPocket[],
} as const;

export const poolStepSeconds = 1 / 120;

const maxCueSpeed = 6.5;
/** People hit the break harder than any other shot. */
const breakBoost = 1.5;
const tipReach = 0.8;
const inverseInertia = 5 / 2; // For a solid sphere, I = (2/5) m r².
const slidingDeceleration = 1.9;
const rollingDeceleration = 0.2;
const ballRestitution = 0.96;
const cushionRestitution = 0.78;
const cushionFriction = 0.18;
const maxContactsPerStep = 128;

type MutableBall = { -readonly [Key in keyof PoolBall]: PoolBall[Key] };
type MovingBall = MutableBall & { removed: boolean };

type Contact = { time: number } & (
  | { type: "pocket"; ball: MovingBall; pocket: PoolPocket }
  | { type: "off-table"; ball: MovingBall }
  | { type: "ball-contact"; ball: MovingBall; other: MovingBall }
  | { type: "cushion-contact"; ball: MovingBall; normal: PoolVector }
);

export function createPoolBall(number: number, position: PoolVector): PoolBall {
  return {
    number,
    position,
    velocity: { x: 0, y: 0 },
    spin: { x: 0, y: 0, z: 0 },
  };
}

/** Applies a cue impulse to a resting cue ball (number 0). */
export function strikePoolCueBall(
  ball: PoolBall,
  shot: PoolShot,
  isBreak = false,
): PoolBall {
  const directionScale = Math.max(
    Math.abs(shot.direction.x),
    Math.abs(shot.direction.y),
  );
  if (
    ball.number !== 0 ||
    ball.velocity.x !== 0 ||
    ball.velocity.y !== 0 ||
    ball.spin.x !== 0 ||
    ball.spin.y !== 0 ||
    ball.spin.z !== 0 ||
    !Number.isFinite(directionScale) ||
    directionScale === 0 ||
    !(shot.power > 0 && shot.power <= 1) ||
    !(dot(shot.tipOffset, shot.tipOffset) <= 1)
  ) {
    throw new RangeError("Invalid pool cue strike");
  }

  const scaled = {
    x: shot.direction.x / directionScale,
    y: shot.direction.y / directionScale,
  };
  const directionLength = magnitude(scaled);
  const direction = {
    x: scaled.x / directionLength,
    y: scaled.y / directionLength,
  };
  const speed = shot.power * maxCueSpeed * (isBreak ? breakBoost : 1);
  const spinScale = (inverseInertia * tipReach * speed) / ballRadius;
  const verticalSpin = shot.tipOffset.y * spinScale;
  return {
    ...ball,
    velocity: { x: direction.x * speed, y: direction.y * speed },
    spin: {
      x: -direction.y * verticalSpin,
      y: direction.x * verticalSpin,
      z: shot.tipOffset.x * spinScale,
    },
  };
}

function applyCloth(ball: MutableBall, seconds: number): void {
  // Slip is the velocity at the ball's point of contact with the cloth.
  const slip = {
    x: ball.velocity.x - ballRadius * ball.spin.y,
    y: ball.velocity.y + ballRadius * ball.spin.x,
  };
  const slipSpeed = magnitude(slip);
  const slideTime = Math.min(
    seconds,
    slipSpeed / ((1 + inverseInertia) * slidingDeceleration),
  );
  if (slideTime > 0) {
    const delta = along(
      { x: 0, y: 0 },
      slip,
      (-slidingDeceleration * slideTime) / slipSpeed,
    );
    ball.velocity = along(ball.velocity, delta, 1);
    ball.spin = {
      x: ball.spin.x + (delta.y * inverseInertia) / ballRadius,
      y: ball.spin.y - (delta.x * inverseInertia) / ballRadius,
      z: ball.spin.z,
    };
  }

  const rollTime = seconds - slideTime;
  const sideSpeed = Math.abs(ball.spin.z);
  const remainingSide = Math.max(
    0,
    sideSpeed - (12 + 0.8 * sideSpeed) * seconds,
  );
  const sideSpin =
    remainingSide === 0 ? 0 : Math.sign(ball.spin.z) * remainingSide;
  if (rollTime === 0) {
    ball.spin = { ...ball.spin, z: sideSpin };
    return;
  }

  const speed = magnitude(ball.velocity);
  const rollingSpeed = speed - rollingDeceleration * rollTime;
  if (rollingSpeed <= 0) {
    ball.velocity = { x: 0, y: 0 };
    ball.spin = { x: 0, y: 0, z: sideSpin };
    return;
  }
  const factor = rollingSpeed / speed;
  ball.velocity = { x: ball.velocity.x * factor, y: ball.velocity.y * factor };
  ball.spin = {
    x: -ball.velocity.y / ballRadius,
    y: ball.velocity.x / ballRadius,
    z: sideSpin,
  };
}

function rotateBall(ball: MutableBall, seconds: number) {
  const spin = ball.spin;
  const speed = Math.hypot(spin.x, spin.y, spin.z);
  if (speed === 0 || seconds === 0) return;
  const halfAngle = (speed * seconds) / 2;
  const scale = Math.sin(halfAngle) / speed;
  const x = spin.x * scale;
  const y = spin.y * scale;
  const z = spin.z * scale;
  const w = Math.cos(halfAngle);
  const pose = ball.orientation ?? poolIdentityOrientation;
  // Apply this sweep's rotation in world coordinates before the next impulse.
  ball.orientation = {
    x: w * pose.x + x * pose.w + y * pose.z - z * pose.y,
    y: w * pose.y - x * pose.z + y * pose.w + z * pose.x,
    z: w * pose.z + x * pose.y - y * pose.x + z * pose.w,
    w: w * pose.w - x * pose.x - y * pose.y - z * pose.z,
  };
}

function cushionContact(ball: MovingBall, cushion: PoolCushion, limit: number) {
  const { start, end, inward } = cushion;
  const tangent = difference(end, start);
  const offset = difference(ball.position, start);
  const toward = -dot(ball.velocity, inward);
  let time = Infinity;
  let normal = inward;
  if (toward > contactSpeedTolerance) {
    const faceTime = Math.max(0, (dot(offset, inward) - ballRadius) / toward);
    if (faceTime <= limit) {
      const alongFace = dot(along(offset, ball.velocity, faceTime), tangent);
      if (alongFace >= 0 && alongFace <= dot(tangent, tangent)) time = faceTime;
    }
  }
  for (const jaw of [start, end]) {
    const jawOffset = difference(ball.position, jaw);
    const jawTime = circleContactTime(jawOffset, ball.velocity, ballRadius);
    if (jawTime > limit || jawTime >= time) continue;
    time = jawTime;
    const atContact = along(jawOffset, ball.velocity, jawTime);
    const distance = magnitude(atContact);
    normal = { x: atContact.x / distance, y: atContact.y / distance };
  }
  return { time, normal };
}

function findContact(
  balls: readonly MovingBall[],
  seconds: number,
): Contact | undefined {
  let next: Contact | undefined;
  let limit = seconds;
  // Capture takes precedence over a solid contact at the same instant.
  for (const ball of balls) {
    if (ball.removed) continue;
    for (const pocket of poolTable.pockets) {
      const offset = difference(ball.position, pocket.center);
      const radius = pocket.captureRadius;
      const time =
        dot(offset, offset) <= radius * radius
          ? 0
          : circleContactTime(offset, ball.velocity, radius);
      if (time > limit || (next && time === limit)) continue;
      next = { type: "pocket", time, ball, pocket };
      limit = time;
    }
    // A ball has left play once it is completely outside the playing surface.
    const {
      position: { x, y },
      velocity,
    } = ball;
    const time = Math.min(
      exitTime(x, velocity.x, length),
      exitTime(y, velocity.y, width),
    );
    if (time <= limit && (!next || time < limit)) {
      next = { type: "off-table", time, ball };
      limit = time;
    }
  }
  for (const [index, ball] of balls.entries()) {
    if (ball.removed) continue;
    for (let otherIndex = index + 1; otherIndex < balls.length; otherIndex++) {
      const other = balls[otherIndex];
      if (!other || other.removed) continue;
      const time = circleContactTime(
        difference(ball.position, other.position),
        difference(ball.velocity, other.velocity),
        2 * ballRadius,
      );
      if (time > limit || (next && time === limit)) continue;
      next = { type: "ball-contact", time, ball, other };
      limit = time;
    }
    for (const cushion of poolTable.cushions) {
      const { time, normal } = cushionContact(ball, cushion, limit);
      if (time > limit || (next && time === limit)) continue;
      next = { type: "cushion-contact", time, ball, normal };
      limit = time;
    }
  }
  return next;
}

function exitTime(position: number, velocity: number, size: number): number {
  if (position < -ballRadius || position > size + ballRadius) return 0;
  if (velocity < 0) return (-ballRadius - position) / velocity;
  if (velocity > 0) return (size + ballRadius - position) / velocity;
  return Infinity;
}

function resolveContact(contact: Contact, time: number): PoolPhysicsEvent {
  const { ball } = contact;
  switch (contact.type) {
    case "ball-contact": {
      const { other } = contact;
      const offset = difference(other.position, ball.position);
      const distance = magnitude(offset);
      const normal = { x: offset.x / distance, y: offset.y / distance };
      const approach = dot(difference(ball.velocity, other.velocity), normal);
      const impulse = ((1 + ballRestitution) * approach) / 2;
      ball.velocity = along(ball.velocity, normal, -impulse);
      other.velocity = along(other.velocity, normal, impulse);
      return { type: contact.type, time, balls: [ball.number, other.number] };
    }
    case "cushion-contact": {
      const { normal } = contact;
      const tangent = { x: -normal.y, y: normal.x };
      const normalImpulse =
        -(1 + cushionRestitution) * dot(ball.velocity, normal);
      const slip = dot(ball.velocity, tangent) - ballRadius * ball.spin.z;
      const limit = cushionFriction * normalImpulse;
      const tangentImpulse = Math.max(
        -limit,
        Math.min(limit, -slip / (1 + inverseInertia)),
      );
      ball.velocity = along(
        along(ball.velocity, normal, normalImpulse),
        tangent,
        tangentImpulse,
      );
      ball.spin = {
        ...ball.spin,
        z: ball.spin.z - (inverseInertia * tangentImpulse) / ballRadius,
      };
      return { type: contact.type, time, ball: ball.number };
    }
    case "pocket":
      ball.removed = true;
      return {
        type: contact.type,
        time,
        ball: ball.number,
        pocket: contact.pocket.id,
        position: ball.position,
      };
    case "off-table":
      ball.removed = true;
      return { type: contact.type, time, ball: ball.number };
  }
}

/** Advances one fixed step from finite, non-overlapping placements with unique ball numbers. */
export function stepPoolPhysics(balls: readonly PoolBall[]): PoolPhysicsStep {
  return advancePoolPhysics(balls);
}

function advancePoolPhysics(
  balls: readonly PoolBall[],
  stopAtFirstContact = false,
) {
  const moving: MovingBall[] = balls
    .map((ball) => ({ ...ball, removed: false }))
    .sort((a, b) => a.number - b.number);
  const events: PoolPhysicsEvent[] = [];
  // Sample cloth drag on either side of the sweep. Contacts use exact impact
  // times for the constant velocities within that sweep.
  for (const ball of moving) applyCloth(ball, poolStepSeconds / 2);

  let remaining = poolStepSeconds;
  // Bound work for contact clusters. On exhaustion keep the last resolved
  // positions so balls cannot tunnel through an unresolved contact.
  while (events.length < maxContactsPerStep) {
    const contact = findContact(moving, remaining);
    const travel = contact?.time ?? remaining;
    for (const ball of moving) {
      if (ball.removed) continue;
      ball.position = along(ball.position, ball.velocity, travel);
      if (!stopAtFirstContact) rotateBall(ball, travel);
    }
    if (!contact) break;
    remaining -= travel;
    events.push(resolveContact(contact, poolStepSeconds - remaining));
    if (stopAtFirstContact) return { balls: moving, events, remaining };
  }

  const active: PoolBall[] = [];
  for (const { removed, ...ball } of moving) {
    if (removed) continue;
    applyCloth(ball, poolStepSeconds / 2);
    active.push(ball);
  }
  return { balls: active, events };
}

export interface PoolAimPreview {
  readonly objectBall: number;
  readonly ghost: PoolVector;
  readonly contact: PoolVector;
  readonly objectEnd: PoolVector;
  readonly cuePath: readonly PoolVector[];
}

/** Predicts a direct first contact and the short, unimpeded response to its impulse. */
export function previewPoolAim(
  balls: readonly PoolBall[],
  shot: PoolShot,
): PoolAimPreview | undefined {
  const cue = balls.find(({ number }) => number === 0);
  if (!cue) return;
  let moving: readonly PoolBall[] = balls.map((ball) =>
    ball === cue ? strikePoolCueBall(cue, shot) : ball,
  );
  let speed = 1;
  while (speed > 0) {
    const step = advancePoolPhysics(moving, true);
    const [contact] = step.events;
    const struck = step.balls[0];
    if (!struck) return;
    if (contact) {
      if (contact.type !== "ball-contact" || contact.balls[0] !== 0) return;
      const object = step.balls.find(
        ({ number }) => number === contact.balls[1],
      );
      if (!object) return;
      const heading = difference(object.position, struck.position);
      const objectSpeed = magnitude(object.velocity);
      return {
        objectBall: object.number,
        ghost: struck.position,
        contact: along(struck.position, heading, 0.5),
        objectEnd: along(
          object.position,
          object.velocity,
          (5.2 * ballRadius) / objectSpeed,
        ),
        cuePath: previewCuePath(struck, step.remaining ?? 0),
      };
    }
    moving = step.balls;
    speed = magnitude(struck.velocity);
  }
}

function previewCuePath(
  cue: PoolBall,
  remaining: number,
): readonly PoolVector[] {
  const path = [cue.position];
  const ball = { ...cue, pocketed: false };
  let length = 5 * ballRadius;
  let seconds = remaining;
  // Show enough of the response to make draw and follow visible, including
  // a nearly stationary cue ball that reverses after a straight impact.
  for (let step = 0; step <= 36 && length > 0; step++) {
    const speed = magnitude(ball.velocity);
    const travel = Math.min(length, seconds * speed);
    if (travel > 0) {
      ball.position = along(ball.position, ball.velocity, travel / speed);
      path.push(ball.position);
      length -= travel;
    }
    applyCloth(ball, poolStepSeconds / 2);
    applyCloth(ball, poolStepSeconds / 2);
    seconds = poolStepSeconds;
  }
  return path;
}
