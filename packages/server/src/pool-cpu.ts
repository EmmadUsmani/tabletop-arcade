import {
  type PoolBall,
  type PoolShot,
  type PoolState,
  type PoolVector,
  placePoolCueBall,
  poolShotTargets,
  poolTable,
} from "@tabletop-arcade/shared";

const { ballRadius, length, pockets, width } = poolTable;
const diameter = 2 * ballRadius;
const medium = {
  aimNoise: 0.009,
  breakAimNoise: 0.0002,
  breakPowerNoise: 0.024,
  powerNoise: 0.035,
  spinChance: 0.2,
  maxSpin: 0.12,
};

type ShotPlan = { direction: PoolVector; power: number; score: number };

function direction(from: PoolVector, to: PoolVector) {
  return { x: to.x - from.x, y: to.y - from.y };
}

function magnitude({ x, y }: PoolVector) {
  return Math.hypot(x, y);
}

function dot(a: PoolVector, b: PoolVector) {
  return a.x * b.x + a.y * b.y;
}

function behind(ball: PoolVector, toward: PoolVector, distance: number) {
  const path = direction(ball, toward);
  const scale = distance / magnitude(path);
  return { x: ball.x - path.x * scale, y: ball.y - path.y * scale };
}

function laneClear(
  from: PoolVector,
  to: PoolVector,
  balls: readonly PoolBall[],
  target: number,
) {
  const lane = direction(from, to);
  const squared = dot(lane, lane);
  if (squared === 0) return false;
  return balls.every(({ number, position }) => {
    if (number === 0 || number === target) return true;
    const offset = direction(from, position);
    const fraction = Math.max(0, Math.min(1, dot(offset, lane) / squared));
    return (
      Math.hypot(offset.x - lane.x * fraction, offset.y - lane.y * fraction) >=
      diameter
    );
  });
}

function onCloth({ x, y }: PoolVector) {
  return (
    x >= ballRadius &&
    x <= length - ballRadius &&
    y >= ballRadius &&
    y <= width - ballRadius
  );
}

function pot(
  cue: PoolVector,
  target: PoolBall,
  pocket: PoolVector,
  balls: readonly PoolBall[],
): ShotPlan | undefined {
  // At impact the cue ball center is one diameter behind the object ball.
  const ghost = behind(target.position, pocket, diameter);
  if (!onCloth(ghost)) return;
  const aim = direction(cue, ghost);
  const exit = direction(target.position, pocket);
  const cueDistance = magnitude(aim);
  const objectDistance = magnitude(exit);
  const cut = dot(aim, exit) / (cueDistance * objectDistance);
  if (
    !(cut >= 0.4) ||
    !laneClear(cue, ghost, balls, target.number) ||
    !laneClear(target.position, pocket, balls, target.number)
  )
    return;
  return {
    direction: aim,
    power:
      0.15 +
      Math.sqrt(cueDistance * 0.045 + (objectDistance * 0.045) / cut ** 2),
    score: cueDistance * 0.6 + objectDistance + (1 - cut) * 2,
  };
}

function targets(state: PoolState) {
  const legal = new Set(poolShotTargets(state));
  return state.balls.filter(({ number }) => legal.has(number));
}

export function choosePoolCpuPlacement(state: PoolState) {
  if (!state.ballInHand || state.turnId === null) return;
  const shooter = state.turnId;
  const legal = targets(state);
  let best: { position: PoolVector; score: number } | undefined;
  for (const target of legal) {
    for (const { center } of pockets) {
      const position = behind(target.position, center, 0.23);
      if (!placePoolCueBall(state, shooter, position)) continue;
      const plan = pot(position, target, center, state.balls);
      if (plan && (!best || plan.score < best.score)) {
        best = { position, score: plan.score };
      }
    }
  }
  if (best) return best.position;

  // If the pocket routes are blocked, place for direct contact instead.
  for (const target of legal) {
    for (let index = 0; index < 12; index++) {
      const angle = (index * Math.PI) / 6;
      const position = {
        x: target.position.x + Math.cos(angle) * 0.16,
        y: target.position.y + Math.sin(angle) * 0.16,
      };
      if (
        placePoolCueBall(state, shooter, position) &&
        laneClear(position, target.position, state.balls, target.number)
      )
        return position;
    }
  }

  // Use the placement rule for the fallback too, including crowded layouts.
  for (const x of [0.25, 0.5, 0.75, 0.125, 0.875]) {
    for (const y of [0.5, 0.25, 0.75, 0.125, 0.875]) {
      const position = { x: x * length, y: y * width };
      if (placePoolCueBall(state, shooter, position)) return position;
    }
  }
}

export function choosePoolCpuShot(
  state: PoolState,
  random = Math.random,
  profile = medium,
): PoolShot | undefined {
  const cue = state.balls.find(({ number }) => number === 0)?.position;
  const legal = targets(state);
  if (!cue || legal.length === 0) return;

  let aim: PoolVector;
  let power: number;
  if (state.isBreak) {
    // The apex is the nearest rack ball to the head of the table.
    const apex = legal.reduce((head, ball) =>
      ball.position.x < head.position.x ? ball : head,
    );
    aim = direction(cue, apex.position);
    power = 0.975;
  } else {
    let best: ShotPlan | undefined;
    for (const target of legal) {
      for (const { center } of pockets) {
        const plan = pot(cue, target, center, state.balls);
        if (plan && (!best || plan.score < best.score)) best = plan;
      }
    }
    if (best) {
      ({ direction: aim, power } = best);
    } else {
      // Favor an open line even if a ball on that line is farther away.
      const contact = legal
        .map((target) => ({
          aim: direction(cue, target.position),
          clear: laneClear(cue, target.position, state.balls, target.number),
        }))
        .sort(
          (a, b) =>
            Number(b.clear) - Number(a.clear) ||
            magnitude(a.aim) - magnitude(b.aim),
        )[0];
      if (!contact) return;
      aim = contact.aim;
      power = 0.47 + magnitude(aim) * 0.04;
    }
  }

  const noise = () => 2 * random() - 1;
  // A cut break spreads the triangle better. Hit the diamond head-on.
  const breakCut =
    state.isBreak && state.mode === "8-ball"
      ? (random() < 0.5 ? -1 : 1) * 0.041
      : 0;
  const angle =
    Math.atan2(aim.y, aim.x) +
    breakCut +
    noise() * (state.isBreak ? profile.breakAimNoise : profile.aimNoise);
  const tipOffset =
    !state.isBreak && random() < profile.spinChance
      ? { x: noise() * profile.maxSpin, y: noise() * profile.maxSpin }
      : { x: 0, y: 0 };
  const powerNoise = state.isBreak
    ? profile.breakPowerNoise
    : profile.powerNoise;
  return {
    direction: { x: Math.cos(angle), y: Math.sin(angle) },
    power: Math.max(0.1, Math.min(1, power + noise() * powerNoise)),
    tipOffset,
  };
}

export function poolCpuThinkMs(fastMotion: boolean, placed: boolean) {
  if (fastMotion) return placed ? 30 : 100;
  return placed ? 350 : 700 + Math.floor(Math.random() * 801);
}
