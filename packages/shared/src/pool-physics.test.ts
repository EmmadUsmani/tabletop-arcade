import { describe, expect, it } from "vitest";
import {
  createPoolBall,
  type PoolBall,
  type PoolPhysicsEvent,
  type PoolShot,
  poolStepSeconds,
  poolTable,
  previewPoolAim,
  stepPoolPhysics,
  strikePoolCueBall,
} from "./index";

const { length, width, ballRadius } = poolTable;
const middle = width / 2;
const diameter = 2 * ballRadius;

function rollingBall(
  number: number,
  x: number,
  y: number,
  vx: number,
  vy: number,
): PoolBall {
  return {
    number,
    position: { x, y },
    velocity: { x: vx, y: vy },
    spin: { x: -vy / ballRadius, y: vx / ballRadius, z: 0 },
  };
}

function advance(balls: readonly PoolBall[], steps: number) {
  const events: PoolPhysicsEvent[] = [];
  for (let step = 0; step < steps; step++) {
    const next = stepPoolPhysics(balls);
    balls = next.balls;
    for (const event of next.events) {
      events.push({ ...event, time: step * poolStepSeconds + event.time });
    }
  }
  return { balls, events };
}

function breakShot(): PoolBall[] {
  const cue = strikePoolCueBall(
    createPoolBall(0, { x: length / 4, y: middle }),
    {
      direction: { x: 1, y: 0 },
      power: 1,
      tipOffset: { x: 0, y: 0 },
    },
  );
  const balls = [cue];
  for (let row = 0; row < 5; row++) {
    for (let column = 0; column <= row; column++) {
      balls.push(
        createPoolBall(balls.length, {
          x: (length * 3) / 4 + Math.sqrt(3) * ballRadius * row,
          y: middle + ballRadius * (2 * column - row),
        }),
      );
    }
  }
  return balls;
}

describe("pool ball contacts", () => {
  it("finds the swept impact and transfers momentum along the line of centers", () => {
    const x = 0.7;
    const gap = 0.023;
    const cue = rollingBall(0, x, middle, 6, 0);
    const object = createPoolBall(1, { x: x + diameter + gap, y: middle });
    const {
      balls: [afterCue, afterObject],
      events,
    } = stepPoolPhysics([cue, object]);
    expect(events).toEqual([
      { type: "ball-contact", time: expect.any(Number), balls: [0, 1] },
    ]);
    expect(events[0]?.time).toBeCloseTo(
      gap / (6 - (0.2 * poolStepSeconds) / 2),
      10,
    );
    expect(afterObject?.velocity.x).toBeCloseTo(5.87, 2);
    expect(afterCue?.velocity.x).toBeCloseTo(0.13, 2);
    expect(afterCue?.velocity.y).toBe(0);
    expect(afterObject?.velocity.y).toBe(0);
    expect(cue.position.x).toBe(x);
    expect(object.velocity.x).toBe(0);
  });

  it("deflects an off-center contact and leaves a near miss alone", () => {
    const cue = rollingBall(0, 0.9, middle, 6.5, 0);
    // Both endpoints of the cue ball's unobstructed sweep miss this ball.
    const skim = createPoolBall(1, { x: 0.926, y: middle + 0.055 });
    const miss = createPoolBall(2, { x: 0.926, y: middle + diameter + 0.001 });
    const { balls, events } = stepPoolPhysics([cue, skim]);

    expect(events).toEqual([
      { type: "ball-contact", time: expect.any(Number), balls: [0, 1] },
    ]);
    expect(balls[0]?.velocity.y).toBeLessThan(0);
    expect(balls[1]?.velocity.y).toBeGreaterThan(0);
    const nearMiss = stepPoolPhysics([cue, miss]);
    expect(nearMiss.events).toEqual([]);
    expect(nearMiss.balls[1]).toEqual(miss);
  });

  it("resolves a chain of contacts in the order they happen within a tick", () => {
    const cue = rollingBall(0, 0.8, middle, 6.5, 0);
    const first = createPoolBall(5, { x: 0.8 + diameter + 0.01, y: middle });
    const second = createPoolBall(2, {
      x: first.position.x + diameter + 0.006,
      y: middle,
    });
    const { events } = stepPoolPhysics([first, second, cue]);

    expect(events).toEqual([
      { type: "ball-contact", time: expect.any(Number), balls: [0, 5] },
      { type: "ball-contact", time: expect.any(Number), balls: [2, 5] },
    ]);
    expect(events[0]?.time).toBeLessThan(events[1]?.time ?? 0);
    expect(events[1]?.time).toBeLessThan(poolStepSeconds);
  });
});

describe("pool cushions and pockets", () => {
  it("rebounds at one ball radius from a flat cushion face", () => {
    const ball = rollingBall(3, 0.7, ballRadius + 0.01, 0, -3);
    const { balls, events } = stepPoolPhysics([ball]);

    expect(events).toEqual([
      { type: "cushion-contact", time: expect.any(Number), ball: 3 },
    ]);
    expect(events[0]?.time).toBeCloseTo(
      0.01 / (3 - (0.2 * poolStepSeconds) / 2),
      10,
    );
    expect(balls[0]?.position.y).toBeGreaterThan(ballRadius);
    expect(balls[0]?.velocity.y).toBeCloseTo(2.33, 2);
  });

  it("deflects a ball on a rounded side-pocket jaw", () => {
    const ball = rollingBall(3, length / 2 + 0.071, 0.12, 0, -2);
    const { balls, events } = advance([ball], 6);

    expect(events).toEqual([
      { type: "cushion-contact", time: expect.any(Number), ball: 3 },
    ]);
    expect(balls[0]?.velocity.x).toBeLessThan(-0.5);
  });

  it.each(poolTable.pockets)("captures a ball in the $id pocket", (pocket) => {
    const dx = Math.sign(length / 2 - pocket.center.x);
    const dy = Math.sign(middle - pocket.center.y);
    const ball = rollingBall(
      0,
      pocket.center.x + dx * 0.28,
      pocket.center.y + dy * 0.28,
      -dx * 3,
      -dy * 3,
    );
    const { events, balls } = advance([ball], 20);

    expect(balls).toEqual([]);
    expect(events).toEqual([
      {
        type: "pocket",
        time: expect.any(Number),
        ball: 0,
        pocket: pocket.id,
        position: expect.any(Object),
      },
    ]);
    const event = events[0];
    if (event?.type !== "pocket") throw new Error("Expected pool capture");
    expect(
      Math.hypot(
        event.position.x - pocket.center.x,
        event.position.y - pocket.center.y,
      ),
    ).toBeCloseTo(pocket.captureRadius, 10);
  });

  it("removes a pocketed ball before checking later contacts", () => {
    const cue = rollingBall(0, length / 2, 0.128, 0, -6);
    const object = rollingBall(1, length / 2, 0.065, 0, -5);
    // The object enters first. The cue reaches the pocket on the next tick.
    const first = stepPoolPhysics([cue, object]);
    expect(first.balls.map((ball) => ball.number)).toEqual([0]);
    expect(first.events).toMatchObject([{ type: "pocket", ball: 1 }]);
    expect(stepPoolPhysics(first.balls).events).toMatchObject([
      { type: "pocket", ball: 0 },
    ]);
  });

  it("records a ball crossing the outer edge without entering a pocket", () => {
    const ball = rollingBall(3, 0.075, -0.023, 0, -3);
    const { balls, events } = stepPoolPhysics([ball]);
    expect(balls).toEqual([]);
    expect(events).toEqual([
      { type: "off-table", time: expect.any(Number), ball: 3 },
    ]);
    expect(events[0]?.time).toBeCloseTo(
      (ballRadius - 0.023) / (3 - (0.2 * poolStepSeconds) / 2),
      10,
    );
  });
});

describe("pool cloth and cue spin", () => {
  const cue = createPoolBall(0, { x: 0.45, y: middle });
  const shot: PoolShot = {
    direction: { x: 4, y: 0 },
    power: 0.17,
    tipOffset: { x: 0, y: 0 },
  };

  it("normalizes aim and rejects invalid strikes", () => {
    const struck = strikePoolCueBall(cue, shot);
    expect(struck.velocity).toEqual({ x: 6.5 * shot.power, y: 0 });
    const diagonal = strikePoolCueBall(cue, {
      ...shot,
      direction: { x: Number.MAX_VALUE, y: Number.MAX_VALUE },
    });
    expect(diagonal.velocity.x).toBeCloseTo((6.5 * shot.power) / Math.SQRT2);
    expect(diagonal.velocity.y).toBe(diagonal.velocity.x);
    expect(() => strikePoolCueBall(struck, shot)).toThrow(RangeError);
    expect(() => strikePoolCueBall({ ...cue, number: 1 }, shot)).toThrow(
      RangeError,
    );
    for (const invalid of [
      { direction: { x: 0, y: 0 } },
      { direction: { x: Infinity, y: 0 } },
      { power: 0 },
      { power: 1.1 },
      { tipOffset: { x: 1, y: 1 } },
    ]) {
      expect(() => strikePoolCueBall(cue, { ...shot, ...invalid })).toThrow(
        RangeError,
      );
    }
  });

  it("transitions from sliding to slower rolling and comes to exact rest", () => {
    const struck = strikePoolCueBall(cue, shot);
    const sliding = advance([struck], 12).balls[0];
    const rolling = advance([struck], 30).balls[0];
    if (!sliding || !rolling)
      throw new Error("Expected pool balls on the table");
    expect(sliding.velocity.x - ballRadius * sliding.spin.y).toBeGreaterThan(
      0.3,
    );
    expect(rolling.velocity.x - ballRadius * rolling.spin.y).toBeCloseTo(0, 10);
    expect(struck.velocity.x - sliding.velocity.x).toBeGreaterThan(0.18);
    expect(
      rolling.velocity.x - (advance([rolling], 12).balls[0]?.velocity.x ?? 0),
    ).toBeCloseTo(0.02, 10);
    const stopped = advance([rolling], 600);
    expect(stopped.events).toEqual([]);
    expect(stopped.balls[0]).toMatchObject({
      velocity: { x: 0, y: 0 },
      spin: { x: 0, y: 0, z: 0 },
    });
    expect(stepPoolPhysics(stopped.balls)).toEqual(stopped);
  });

  it.each([-1, 1])(
    "moves the cue ball according to vertical tip offset %s after contact",
    (y) => {
      const object = createPoolBall(1, { x: cue.position.x + 0.22, y: middle });
      const struck = strikePoolCueBall(cue, {
        ...shot,
        power: 0.45,
        tipOffset: { x: 0, y },
      });
      const { balls, events } = advance([struck, object], 24);

      expect(events).toMatchObject([{ type: "ball-contact", balls: [0, 1] }]);
      expect((balls[0]?.velocity.x ?? 0) * y).toBeGreaterThan(0.15);
      expect(balls[1]?.velocity.x).toBeGreaterThan(1);
    },
  );

  it("changes the cushion rebound with opposite side spins and lets the spin die out", () => {
    const start = createPoolBall(0, { x: 0.7, y: 0.16 });
    const aim = { direction: { x: 0, y: -1 }, power: 0.4 };
    const left = strikePoolCueBall(start, {
      ...aim,
      tipOffset: { x: -1, y: 0 },
    });
    const right = strikePoolCueBall(start, {
      ...aim,
      tipOffset: { x: 1, y: 0 },
    });
    const leftBounce = advance([left], 12);
    const rightBounce = advance([right], 12);

    expect(leftBounce.events).toMatchObject([
      { type: "cushion-contact", ball: 0 },
    ]);
    expect(rightBounce.events).toEqual(leftBounce.events);
    expect(leftBounce.balls[0]?.velocity.x).toBeGreaterThan(0.3);
    expect(rightBounce.balls[0]?.velocity.x).toBeLessThan(-0.3);
    const spinInPlace = { ...cue, spin: { x: 0, y: 0, z: 120 } };
    const stopped = advance([spinInPlace], 600);
    expect(stopped).toMatchObject({ balls: [cue], events: [] });
    expect(stepPoolPhysics(stopped.balls)).toEqual(stopped);
  });

  it("uses the sweep's angular velocity to turn a stationary ball with side spin", () => {
    const spinInPlace = { ...cue, spin: { x: 0, y: 0, z: 120 } };
    const ball = stepPoolPhysics([spinInPlace]).balls[0];
    const sweepSpin = 120 - (12 + 0.8 * 120) * (poolStepSeconds / 2);
    const halfAngle = (sweepSpin * poolStepSeconds) / 2;
    expect(ball?.position).toEqual(cue.position);
    expect(ball?.orientation).toEqual({
      x: 0,
      y: 0,
      z: Math.sin(halfAngle),
      w: Math.cos(halfAngle),
    });
  });

  it("rolls at the simulated rate and turns in reverse on a draw strike", () => {
    const rolling = rollingBall(0, cue.position.x, middle, 2, 0);
    const rolled = advance([rolling], 5).balls[0];
    if (!rolled?.orientation) throw new Error("Expected a changed pose");
    const angle = (rolled.position.x - rolling.position.x) / ballRadius;
    expect(rolled.orientation.y).toBeCloseTo(Math.sin(angle / 2), 12);
    expect(rolled.orientation.w).toBeCloseTo(Math.cos(angle / 2), 12);

    const draw = strikePoolCueBall(cue, {
      ...shot,
      tipOffset: { x: 0, y: -1 },
    });
    const drawn = stepPoolPhysics([draw]).balls[0];
    expect(drawn?.position.x).toBeGreaterThan(cue.position.x);
    expect(drawn?.orientation?.y).toBeLessThan(0);
  });
});

describe("first-contact aim preview", () => {
  it.each([
    { name: "straight", cut: 0, spin: 0, power: 0.58 },
    { name: "cut", cut: 0.038, spin: 0.25, power: 0.55 },
    { name: "draw", cut: 0, spin: -1, power: 0.65 },
    { name: "follow", cut: 0, spin: 1, power: 0.48 },
  ])(
    "matches ghost, contact and both paths on a $name shot",
    ({ cut, spin, power }) => {
      const cue = createPoolBall(0, { x: 0.5, y: middle });
      const object = createPoolBall(1, { x: 0.94, y: middle + cut });
      const shot = {
        direction: { x: 1, y: 0 },
        power,
        tipOffset: { x: 0, y: spin },
      };
      const preview = previewPoolAim([object, cue], shot);
      if (!preview) throw new Error("Expected a first-contact preview");
      const ghostX = object.position.x - Math.sqrt(diameter ** 2 - cut ** 2);
      expect(preview.objectBall).toBe(1);
      expect(preview.ghost.x).toBeCloseTo(ghostX, 10);
      expect(preview.ghost.y).toBeCloseTo(middle, 10);
      expect(preview.contact.x).toBeCloseTo(
        (ghostX + object.position.x) / 2,
        10,
      );
      expect(preview.contact.y).toBeCloseTo(middle + cut / 2, 10);

      let balls: readonly PoolBall[] = [strikePoolCueBall(cue, shot), object];
      let first: ReturnType<typeof stepPoolPhysics> | undefined;
      for (let i = 0; i < 60; i++) {
        const next = stepPoolPhysics(balls);
        balls = next.balls;
        if (next.events.length) {
          first = next;
          break;
        }
      }
      expect(first?.events).toMatchObject([
        { type: "ball-contact", balls: [0, 1] },
      ]);
      const velocity = balls[1]?.velocity;
      if (!velocity) throw new Error("Expected object ball velocity");
      const dx = preview.objectEnd.x - preview.contact.x;
      const dy = preview.objectEnd.y - preview.contact.y;
      expect(dx * velocity.y - dy * velocity.x).toBeCloseTo(0, 10);
      expect(dx * velocity.x + dy * velocity.y).toBeGreaterThan(0);

      const [ghost, ...path] = preview.cuePath;
      expect(ghost).toEqual(preview.ghost);
      expect(path.length).toBeGreaterThan(5);
      for (const point of path.slice(0, -1)) {
        expect(point.x).toBeCloseTo(balls[0]?.position.x ?? NaN, 10);
        expect(point.y).toBeCloseTo(balls[0]?.position.y ?? NaN, 10);
        balls = stepPoolPhysics(balls).balls;
      }
      if (spin === -1) expect(path.at(-1)?.x).toBeLessThan(ghostX);
      if (spin === 1) expect(path.at(-1)?.x).toBeGreaterThan(ghostX);
      if (cut) expect(path.at(-1)?.y).toBeLessThan(middle);
    },
  );

  it("stops at a cushion or pocket and leaves a short miss without a guide", () => {
    const cue = createPoolBall(0, { x: 0.5, y: middle });
    const object = createPoolBall(1, { x: 0.94, y: middle });
    const shot = {
      direction: { x: 1, y: 0 },
      power: 1,
      tipOffset: { x: 0, y: 0 },
    };
    expect(
      previewPoolAim([cue, object], { ...shot, power: 0.01 }),
    ).toBeUndefined();
    expect(
      previewPoolAim([cue, object], { ...shot, direction: { x: -1, y: 0 } }),
    ).toBeUndefined();
    const sidePocket = createPoolBall(0, { x: length / 2, y: 0.14 });
    expect(
      previewPoolAim([sidePocket, object], {
        ...shot,
        direction: { x: 0, y: -1 },
      }),
    ).toBeUndefined();
  });
});

it("replays a full-power break deterministically with legal positions through rest", () => {
  const start = breakShot();
  const result = advance(start, 2400);
  expect(advance([...start].reverse(), 2400)).toEqual(result);
  expect(result.events[0]).toMatchObject({
    type: "ball-contact",
    balls: [0, 1],
  });
  expect(result.events.some(({ type }) => type === "cushion-contact")).toBe(
    true,
  );

  const pocketed = result.events.flatMap((event) =>
    event.type === "pocket" ? [event.ball] : [],
  );
  expect(
    [...result.balls.map((ball) => ball.number), ...pocketed].sort(
      (a, b) => a - b,
    ),
  ).toEqual(start.map((ball) => ball.number));
  for (const ball of result.balls) {
    expect(ball.position.x).toBeGreaterThanOrEqual(0);
    expect(ball.position.x).toBeLessThanOrEqual(length);
    expect(ball.position.y).toBeGreaterThanOrEqual(0);
    expect(ball.position.y).toBeLessThanOrEqual(width);
    expect(ball.velocity).toEqual({ x: 0, y: 0 });
    expect(ball.spin).toEqual({ x: 0, y: 0, z: 0 });
    for (const other of result.balls) {
      if (other.number <= ball.number) continue;
      expect(
        Math.hypot(
          ball.position.x - other.position.x,
          ball.position.y - other.position.y,
        ),
      ).toBeGreaterThanOrEqual(diameter - 1e-8);
    }
  }
});
