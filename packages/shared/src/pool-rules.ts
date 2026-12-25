import {
  createPoolBall,
  type PoolBall,
  type PoolPhysicsEvent,
  type PoolPhysicsStep,
  type PoolShot,
  type PoolVector,
  poolStepSeconds,
  poolTable,
  stepPoolPhysics,
  strikePoolCueBall,
} from "./pool-physics";

export const poolFouls = [
  "scratch",
  "no-contact",
  "wrong-first-ball",
  "illegal-break",
  "no-rail-or-pocket",
  "ball-off-table",
] as const;
export type PoolFoul = (typeof poolFouls)[number];

export interface PoolShotOutcome {
  readonly shooterId: string;
  readonly firstContact: number | null;
  readonly pocketed: readonly number[];
  readonly fouls: readonly PoolFoul[];
}

export interface PoolState {
  readonly mode: "8-ball" | "9-ball";
  readonly playerIds: readonly string[];
  readonly turnId: string | null;
  readonly winnerId: string | null;
  readonly balls: readonly PoolBall[];
  readonly isBreak: boolean;
  readonly ballInHand: boolean;
  /** The 8-ball table is open while this is null. */
  readonly solidsPlayerId: string | null;
  readonly lastShot: PoolShotOutcome | null;
}

export const poolSeatCount = { min: 2, max: 6 } as const;
export const poolMaxShotSteps = 60 / poolStepSeconds;

const { length, width, ballRadius, pockets } = poolTable;
const headSpot = length / 4;
const footSpot = (3 * length) / 4;
const middle = width / 2;
const diameter = 2 * ballRadius;

function isSolid(ball: number): boolean {
  return ball >= 1 && ball <= 7;
}

function isStripe(ball: number): boolean {
  return ball >= 9 && ball <= 15;
}

function rackPoolBalls(mode: PoolState["mode"], random: () => number) {
  const rows = mode === "8-ball" ? [1, 2, 3, 4, 5] : [1, 2, 3, 2, 1];
  const count = mode === "8-ball" ? 15 : 9;
  const numbers: number[] = [];
  // Draw without replacement. The order of the draws also randomizes each
  // corner choice when the 8-ball rack needs one ball from each group.
  const remaining = Array.from({ length: count }, (_, i) => i + 1);
  while (remaining.length > 0) {
    const [number] = remaining.splice(
      Math.floor(random() * remaining.length),
      1,
    );
    if (number === undefined) throw new RangeError("Invalid pool rack draw");
    numbers.push(number);
  }

  // Rack slots are numbered from the apex, left to right within each row.
  const fixed = new Map<number, number | undefined>();
  if (mode === "8-ball") {
    const solid = numbers.find(isSolid);
    const stripe = numbers.find(isStripe);
    const solidOnLeft = random() < 0.5;
    fixed.set(5, 8);
    fixed.set(11, solidOnLeft ? solid : stripe);
    fixed.set(15, solidOnLeft ? stripe : solid);
  } else {
    fixed.set(1, 1);
    fixed.set(5, 9);
  }
  const reserved = new Set(fixed.values());
  const loose = numbers.filter((number) => !reserved.has(number));
  const balls = [createPoolBall(0, { x: headSpot, y: middle })];
  // Real racks have uneven hairline gaps. In a perfect one, a square break
  // rings straight through to the corner balls and leaves the rest standing.
  // Each ball sits up to half the slack off its spot, so none can touch.
  const slack = 0.0001;
  const spacing = diameter + slack + 0.000001;
  const offSpot = () => {
    const angle = random() * 2 * Math.PI;
    return {
      x: (Math.cos(angle) * slack) / 2,
      y: (Math.sin(angle) * slack) / 2,
    };
  };
  for (const [row, size] of rows.entries()) {
    for (let column = 0; column < size; column++) {
      const number = fixed.get(balls.length) ?? loose.shift();
      if (number === undefined) throw new Error("Incomplete pool rack");
      const off = offSpot();
      balls.push(
        createPoolBall(number, {
          x: footSpot + (Math.sqrt(3) / 2) * spacing * row + off.x,
          y: middle + spacing * (column - (size - 1) / 2) + off.y,
        }),
      );
    }
  }
  return balls.sort((a, b) => a.number - b.number);
}

export function createPoolGame(
  playerIds: readonly string[],
  random = Math.random,
): PoolState {
  const [breaker] = playerIds;
  if (
    breaker === undefined ||
    playerIds.length < poolSeatCount.min ||
    playerIds.length > poolSeatCount.max ||
    new Set(playerIds).size !== playerIds.length
  ) {
    throw new RangeError("Pool requires two to six distinct players");
  }
  const mode = playerIds.length === poolSeatCount.min ? "8-ball" : "9-ball";
  return {
    mode,
    playerIds: [...playerIds],
    turnId: breaker,
    winnerId: null,
    balls: rackPoolBalls(mode, random),
    isBreak: true,
    ballInHand: false,
    solidsPlayerId: null,
    lastShot: null,
  };
}

/** Object balls the shooter can legally contact first. */
export function poolShotTargets(state: PoolState): readonly number[] {
  if (state.turnId === null) return [];
  const objects = state.balls.map(({ number }) => number).filter((n) => n > 0);
  if (state.mode === "9-ball") {
    return objects.length === 0 ? [] : [Math.min(...objects)];
  }
  if (state.isBreak) return objects;
  if (state.solidsPlayerId === null) {
    // If a group is already gone, either player can play the 8 for that group.
    const bothGroupsRemain = objects.some(isSolid) && objects.some(isStripe);
    return bothGroupsRemain ? objects.filter((n) => n !== 8) : objects;
  }
  const group = objects.filter(
    state.turnId === state.solidsPlayerId ? isSolid : isStripe,
  );
  return group.length > 0 ? group : [8];
}

function distanceSquared(a: PoolVector, b: PoolVector): number {
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2;
}

/** The shooter can reposition the cue ball until committing to a shot. */
export function placePoolCueBall(
  state: PoolState,
  playerId: string,
  position: PoolVector,
): PoolState | null {
  if (
    state.turnId !== playerId ||
    (!state.isBreak && !state.ballInHand) ||
    !(position.x >= ballRadius && position.x <= length - ballRadius) ||
    !(position.y >= ballRadius && position.y <= width - ballRadius) ||
    (state.isBreak && position.x > headSpot) ||
    pockets.some(
      ({ center, captureRadius }) =>
        distanceSquared(position, center) <= captureRadius ** 2,
    ) ||
    state.balls.some(
      ({ number, position: other }) =>
        number !== 0 && distanceSquared(position, other) < diameter ** 2,
    )
  ) {
    return null;
  }
  return {
    ...state,
    balls: [
      createPoolBall(0, { ...position }),
      ...state.balls.filter(({ number }) => number !== 0),
    ],
  };
}

function nextPlayer(state: PoolState, shooterId: string): string {
  const nextIndex =
    (state.playerIds.indexOf(shooterId) + 1) % state.playerIds.length;
  const next = state.playerIds[nextIndex];
  if (next === undefined) throw new Error("Missing pool seat");
  return next;
}

function cueContact(event: PoolPhysicsEvent): number | null {
  if (event.type !== "ball-contact") return null;
  const [first, second] = event.balls;
  if (first === 0) return second;
  return second === 0 ? first : null;
}

function adjudicateShot(
  state: PoolState,
  shooterId: string,
  events: readonly PoolPhysicsEvent[],
): PoolShotOutcome {
  const pocketed = events.flatMap((event) =>
    event.type === "pocket" ? [event.ball] : [],
  );
  const contactIndex = events.findIndex((event) => cueContact(event) !== null);
  const contact = events[contactIndex];
  const firstContact = contact ? cueContact(contact) : null;
  const fouls: PoolFoul[] = [];
  if (pocketed.includes(0)) fouls.push("scratch");
  if (events.some((event) => event.type === "off-table"))
    fouls.push("ball-off-table");
  if (firstContact === null) {
    fouls.push("no-contact");
  } else {
    if (!poolShotTargets(state).includes(firstContact)) {
      fouls.push("wrong-first-ball");
    }
    const afterContact = events.slice(contactIndex + 1);
    const objectPocketed = afterContact.some(
      (event) => event.type === "pocket" && event.ball !== 0,
    );
    const rails = new Set(
      afterContact.flatMap((event) =>
        event.type === "cushion-contact" ? [event.ball] : [],
      ),
    );
    if (state.isBreak) {
      rails.delete(0);
      if (!objectPocketed && rails.size < 4) fouls.push("illegal-break");
    } else if (!objectPocketed && rails.size === 0) {
      fouls.push("no-rail-or-pocket");
    }
  }
  return { shooterId, firstContact, pocketed, fouls };
}

function spotPoolBall(number: number, balls: readonly PoolBall[]): PoolBall {
  // Use the foot spot, then the nearest clear point toward the foot rail.
  // Each ball crossing the center line of the spot creates a blocked interval.
  const clearance = diameter + 0.000001;
  const blocked = balls.flatMap(({ position: { x, y } }) => {
    const offset = Math.abs(y - middle);
    if (offset >= clearance) return [];
    const halfSpan = Math.sqrt(clearance ** 2 - offset ** 2);
    return [{ left: x - halfSpan, right: x + halfSpan }];
  });
  let x = footSpot;
  for (const { left, right } of blocked.sort((a, b) => a.left - b.left)) {
    if (left > x) break;
    x = Math.max(x, right);
  }
  if (x > length - ballRadius) {
    x = footSpot;
    for (const { left, right } of blocked.sort((a, b) => b.right - a.right)) {
      if (right < x) break;
      x = Math.min(x, left);
    }
  }
  return createPoolBall(number, { x, y: middle });
}

/**
 * Resolves trusted, settled physics. Events must be in impact order across
 * the whole shot, and balls must contain only the balls still on the table.
 */
export function resolvePoolShot(
  state: PoolState,
  result: PoolPhysicsStep,
): PoolState {
  const shooterId = state.turnId;
  if (shooterId === null) throw new Error("Pool rack is already complete");
  const lastShot = adjudicateShot(state, shooterId, result.events);
  const { pocketed, fouls, firstContact } = lastShot;
  const offTable = result.events.flatMap((event) =>
    event.type === "off-table" ? [event.ball] : [],
  );
  const foul = fouls.length > 0;
  const next = nextPlayer(state, shooterId);
  let winnerId: string | null = null;
  let solidsPlayerId = state.solidsPlayerId;
  let keepsTurn = false;
  let ballToSpot: 8 | 9 | null = null;

  if (state.mode === "9-ball") {
    if (pocketed.includes(9)) {
      if (foul) ballToSpot = 9;
      else winnerId = shooterId;
    }
    keepsTurn = pocketed.some((number) => number !== 0);
  } else if (state.isBreak) {
    if (pocketed.includes(8)) ballToSpot = 8;
    keepsTurn = pocketed.some((number) => number !== 0);
  } else if (pocketed.includes(8) || offTable.includes(8)) {
    winnerId = !foul && firstContact === 8 ? shooterId : next;
  } else if (!foul) {
    if (solidsPlayerId === null) {
      const firstGroupBall = pocketed.find((n) => isSolid(n) || isStripe(n));
      if (firstGroupBall !== undefined) {
        solidsPlayerId = isSolid(firstGroupBall) ? shooterId : next;
      }
    }
    keepsTurn =
      solidsPlayerId !== null &&
      pocketed.some(solidsPlayerId === shooterId ? isSolid : isStripe);
  }

  const ballInHand = winnerId === null && foul;
  const balls = result.balls.filter(
    ({ number }) => !ballInHand || number !== 0,
  );
  if (ballToSpot !== null) balls.push(spotPoolBall(ballToSpot, balls));
  for (const number of offTable) {
    if (number !== 0) balls.push(spotPoolBall(number, balls));
  }

  return {
    ...state,
    turnId: winnerId !== null ? null : !foul && keepsTurn ? shooterId : next,
    winnerId,
    balls: balls.sort((a, b) => a.number - b.number),
    isBreak: false,
    ballInHand,
    solidsPlayerId,
    lastShot,
  };
}

function isResting({ velocity, spin }: PoolBall): boolean {
  return (
    velocity.x === 0 &&
    velocity.y === 0 &&
    spin.x === 0 &&
    spin.y === 0 &&
    spin.z === 0
  );
}

/** Applies a player command and settles one shot with the shared physics. */
export function playPoolShot(
  state: PoolState,
  playerId: string,
  shot: PoolShot,
  onStep?: (step: number, balls: readonly PoolBall[], settled: boolean) => void,
): PoolState | null {
  const cue = state.balls.find(({ number }) => number === 0);
  if (state.turnId !== playerId || !cue || !state.balls.every(isResting)) {
    return null;
  }
  let struck: PoolBall;
  try {
    struck = strikePoolCueBall(cue, shot, state.isBreak);
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }

  let balls: readonly PoolBall[] = state.balls.map((ball) =>
    ball.number === 0 ? struck : ball,
  );
  const events: PoolPhysicsEvent[] = [];
  for (let step = 0; step < poolMaxShotSteps; step++) {
    const result = stepPoolPhysics(balls);
    balls = result.balls;
    for (const event of result.events) {
      events.push({ ...event, time: step * poolStepSeconds + event.time });
    }
    const settled = balls.every(isResting);
    onStep?.(step + 1, balls, settled);
    if (settled) return resolvePoolShot(state, { balls, events });
  }
  throw new Error("Pool shot did not settle within 60 seconds");
}
