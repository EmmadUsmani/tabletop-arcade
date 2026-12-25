import {
  along,
  circleContactTime,
  difference,
  dot,
  magnitude,
  type Vector2,
} from "./physics-2d";

export type { Vector2 };
export type AirHockeySeat = 0 | 1;
export const airHockeySeatCount = 2;
export const airHockeyStepsPerSecond = 60;
export const airHockeyStepMs = 1_000 / airHockeyStepsPerSecond;
export const airHockeyFrameSteps = 2;
export const airHockeyWinningScore = 7;
export const airHockeyPushSteps = 6;
export const airHockeyPushCooldownSteps = 20;

export const airHockeyTable = {
  width: 1.2,
  length: 2.05,
  goalWidth: 0.48,
  puckRadius: 0.043,
  malletRadius: 0.087,
} as const;

const { width, length, goalWidth, puckRadius, malletRadius } = airHockeyTable;
const halfWidth = width / 2;
const halfLength = length / 2;
const halfGoal = goalWidth / 2;
const stepSeconds = 1 / airHockeyStepsPerSecond;
const malletSpeed = 3.8;
const maxPuckSpeed = 4.25;
const puckDrag = 0.45;
const puckRestitution = 0.87;
const strikeRestitution = 0.25;
const cornerStallSteps = airHockeyStepsPerSecond * 1.5;
const cornerStallDistance = 0.075 * stepSeconds;
const zero = { x: 0, y: 0 };
const rails = [
  { normal: { x: -1, y: 0 }, limit: halfWidth },
  { normal: { x: 1, y: 0 }, limit: halfWidth },
  { normal: { x: 0, y: -1 }, limit: halfLength },
  { normal: { x: 0, y: 1 }, limit: halfLength },
] as const;
const posts = [-halfLength, halfLength].flatMap((y) =>
  [-halfGoal, halfGoal].map((x) => ({ x, y })),
);

export interface AirHockeyFrame {
  readonly tick: number;
  readonly rally: number;
  readonly puck: Vector2;
  /** Lets each client carry the puck forward between frames. */
  readonly velocity: Vector2;
  readonly mallets: readonly [Vector2, Vector2];
  readonly score: readonly [number, number];
  readonly serveTicks: number;
  readonly lastGoal: AirHockeySeat | null;
  readonly winner: AirHockeySeat | null;
}

export interface AirHockeyState extends AirHockeyFrame {
  readonly cornerStallTicks: number;
}

export function otherAirHockeySeat(seat: AirHockeySeat): AirHockeySeat {
  return seat === 0 ? 1 : 0;
}

export function createAirHockey(): AirHockeyState {
  return {
    tick: 0,
    rally: 0,
    puck: zero,
    velocity: zero,
    cornerStallTicks: 0,
    mallets: [
      { x: 0, y: halfLength * 0.68 },
      { x: 0, y: -halfLength * 0.68 },
    ],
    score: [0, 0],
    serveTicks: 0,
    lastGoal: null,
    winner: null,
  };
}

export function clampAirHockeyMallet(
  seat: AirHockeySeat,
  target: Vector2,
): Vector2 {
  const sign = seat === 0 ? 1 : -1;
  const side = halfWidth - malletRadius;
  return {
    x: Math.max(-side, Math.min(side, target.x)),
    y:
      sign *
      Math.max(
        malletRadius,
        Math.min(halfLength - malletRadius, sign * target.y),
      ),
  };
}

export function airHockeyPushTarget(seat: AirHockeySeat, target: Vector2) {
  return clampAirHockeyMallet(seat, {
    x: target.x,
    y: target.y + (seat === 0 ? -0.22 : 0.22),
  });
}

export function moveAirHockeyMallet(
  from: Vector2,
  target: Vector2,
  seconds: number,
  speed = malletSpeed,
) {
  const offset = difference(target, from);
  const distance = magnitude(offset);
  const travel = speed * seconds;
  return distance <= travel ? target : along(from, offset, travel / distance);
}

type Contact =
  | { time: number; goal: AirHockeySeat }
  | { time: number; normal: Vector2; velocity: Vector2 };

function circleContact(
  puck: Vector2,
  velocity: Vector2,
  center: Vector2,
  centerVelocity: Vector2,
  radius: number,
  limit: number,
): Contact | undefined {
  const offset = difference(puck, center);
  const relativeVelocity = difference(velocity, centerVelocity);
  const time = circleContactTime(offset, relativeVelocity, radius);
  if (time > limit) return;
  const atContact = along(offset, relativeVelocity, time);
  const distance = magnitude(atContact);
  if (distance > 0) {
    return {
      time,
      normal: { x: atContact.x / distance, y: atContact.y / distance },
      velocity: centerVelocity,
    };
  }
}

function firstContact(
  puck: Vector2,
  velocity: Vector2,
  mallets: AirHockeyFrame["mallets"],
  malletVelocities: AirHockeyFrame["mallets"],
  seconds: number,
): Contact | undefined {
  let contact: Contact | undefined;
  for (const { normal, limit } of rails) {
    const toward = -dot(velocity, normal);
    if (toward <= 0) continue;
    const time = Math.max(0, (limit - puckRadius + dot(puck, normal)) / toward);
    if (time > (contact?.time ?? seconds)) continue;
    const endRail = normal.y !== 0;
    const xAtRail = puck.x + velocity.x * time;
    if (endRail && Math.abs(xAtRail) < halfGoal) {
      const crossing = Math.max(0, (limit + dot(puck, normal)) / toward);
      if (
        crossing <= (contact?.time ?? seconds) &&
        Math.abs(puck.x + velocity.x * crossing) <= halfGoal
      ) {
        contact = { time: crossing, goal: normal.y > 0 ? 0 : 1 };
      }
      continue;
    }
    contact = { time, normal, velocity: zero };
  }
  // Rounded ends of the rails and the moving mallets can be hit between fixed steps.
  for (const post of posts) {
    contact =
      circleContact(
        puck,
        velocity,
        post,
        zero,
        puckRadius,
        contact?.time ?? seconds,
      ) ?? contact;
  }
  for (const seat of [0, 1] as const) {
    contact =
      circleContact(
        puck,
        velocity,
        mallets[seat],
        malletVelocities[seat],
        puckRadius + malletRadius,
        contact?.time ?? seconds,
      ) ?? contact;
  }
  return contact;
}

function finishRally(
  state: AirHockeyState,
  goal: AirHockeySeat | null,
  serveDelayTicks: number,
): AirHockeyState {
  const score: [number, number] = [...state.score];
  if (goal !== null) score[goal] += 1;
  const winner =
    goal !== null && score[goal] >= airHockeyWinningScore ? goal : null;
  return {
    ...createAirHockey(),
    ...(winner !== null && { puck: state.puck, mallets: state.mallets }),
    tick: state.tick,
    rally: state.rally + 1,
    score,
    serveTicks: winner === null ? serveDelayTicks : 0,
    lastGoal: goal,
    winner,
  };
}

export function stepAirHockey(
  state: AirHockeyState,
  targets: AirHockeyFrame["mallets"],
  serveDelayTicks = airHockeyStepsPerSecond,
): AirHockeyState {
  if (state.winner !== null) return state;
  const tick = state.tick + 1;
  if (state.serveTicks > 0) {
    return { ...state, tick, serveTicks: state.serveTicks - 1 };
  }

  const nextMallets = [
    moveAirHockeyMallet(
      state.mallets[0],
      clampAirHockeyMallet(0, targets[0]),
      stepSeconds,
    ),
    moveAirHockeyMallet(
      state.mallets[1],
      clampAirHockeyMallet(1, targets[1]),
      stepSeconds,
    ),
  ] as const;
  const mallets: [Vector2, Vector2] = [...state.mallets];
  const malletVelocities = [
    along(
      zero,
      difference(nextMallets[0], mallets[0]),
      airHockeyStepsPerSecond,
    ),
    along(
      zero,
      difference(nextMallets[1], mallets[1]),
      airHockeyStepsPerSecond,
    ),
  ] as const;
  let puck = state.puck;
  let velocity = along(zero, state.velocity, 1 - puckDrag * stepSeconds);
  let remaining = stepSeconds;
  // Bound the work even when the puck is pinned between a mallet and a rail.
  for (let hits = 0; remaining > 0 && hits < 12; hits += 1) {
    const contact = firstContact(
      puck,
      velocity,
      mallets,
      malletVelocities,
      remaining,
    );
    const travel = contact?.time ?? remaining;
    puck = along(puck, velocity, travel);
    if (!contact) {
      remaining = 0;
      break;
    }
    if ("goal" in contact) {
      return finishRally(
        { ...state, tick, puck, mallets: nextMallets },
        contact.goal,
        serveDelayTicks,
      );
    }
    remaining -= travel;
    mallets[0] = along(mallets[0], malletVelocities[0], travel);
    mallets[1] = along(mallets[1], malletVelocities[1], travel);
    const approach = dot(
      difference(contact.velocity, velocity),
      contact.normal,
    );
    // Rails and passive saves keep their bounce. A moving mallet adds less
    // rebound speed while still separating from the puck.
    const puckApproach = Math.max(
      0,
      Math.min(approach, -dot(velocity, contact.normal)),
    );
    const rebound =
      puckRestitution * puckApproach +
      strikeRestitution * (approach - puckApproach);
    velocity = along(velocity, contact.normal, approach + rebound);
    const speed = magnitude(velocity);
    if (speed > maxPuckSpeed) {
      // Keep enough speed along the normal to escape the moving mallet.
      const normalSpeed = dot(velocity, contact.normal);
      const cappedNormal = Math.min(normalSpeed, maxPuckSpeed);
      const tangent = along(velocity, contact.normal, -normalSpeed);
      const tangentSpeed = magnitude(tangent);
      const tangentLimit = Math.sqrt(maxPuckSpeed ** 2 - cappedNormal ** 2);
      velocity = along(
        along(zero, contact.normal, cappedNormal),
        tangent,
        tangentSpeed > tangentLimit ? tangentLimit / tangentSpeed : 1,
      );
    }
    puck = along(puck, contact.normal, 1e-8);
  }
  // A trapped puck can resume as soon as one of the contact surfaces moves away.
  if (remaining > 0) velocity = zero;
  const displacement = difference(puck, state.puck);
  const stalledInCorner =
    Math.abs(puck.x) >= halfWidth - 2 * puckRadius &&
    Math.abs(puck.y) >= halfLength - 2 * puckRadius &&
    dot(displacement, displacement) <= cornerStallDistance ** 2;
  const cornerStallTicks = stalledInCorner ? state.cornerStallTicks + 1 : 0;
  const next = {
    ...state,
    tick,
    puck,
    velocity,
    mallets: nextMallets,
    cornerStallTicks,
  };
  return cornerStallTicks >= cornerStallSteps
    ? finishRally(next, null, serveDelayTicks)
    : next;
}
