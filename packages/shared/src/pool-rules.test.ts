import { describe, expect, it } from "vitest";
import {
  createPoolBall,
  createPoolGame,
  type PoolPhysicsEvent,
  type PoolState,
  placePoolCueBall,
  playPoolShot,
  poolShotTargets,
  poolTable,
  resolvePoolShot,
} from "./index";

const { length, width, ballRadius } = poolTable;
const headSpot = length / 4;
const footSpot = (3 * length) / 4;
const middle = width / 2;
const diameter = 2 * ballRadius;
const twoPlayers = ["Ada", "Bea"];
const threePlayers = ["Ada", "Bea", "Cal"];

function atTable(
  numbers: number[],
  players = twoPlayers,
  solidsPlayerId: string | null = null,
): PoolState {
  return {
    ...createPoolGame(players, () => 0.5),
    isBreak: false,
    solidsPlayerId,
    balls: [0, ...numbers].map((number, i) =>
      createPoolBall(number, { x: 0.2 + i / 10, y: middle }),
    ),
  };
}

function contact(ball: number): PoolPhysicsEvent {
  return { type: "ball-contact", balls: [0, ball], time: 0 };
}

function rail(ball: number): PoolPhysicsEvent {
  return { type: "cushion-contact", ball, time: 0 };
}

function pocket(ball: number): PoolPhysicsEvent {
  return {
    type: "pocket",
    ball,
    pocket: "top-left",
    position: { x: ballRadius, y: ballRadius },
    time: 0,
  };
}

function resolve(state: PoolState, ...events: PoolPhysicsEvent[]) {
  const pocketed = events.flatMap((event) =>
    event.type === "pocket" ? [event.ball] : [],
  );
  return resolvePoolShot(state, {
    balls: state.balls.filter(({ number }) => !pocketed.includes(number)),
    events: events.map((event, i) => ({ ...event, time: i / 10 })),
  });
}

function ballNumbers(state: PoolState) {
  return state.balls.map(({ number }) => number);
}

describe("Pool rack and placement", () => {
  it.each(["8-ball", "9-ball"] as const)(
    "racks %s with separated balls and the required positions",
    (mode) => {
      const players = mode === "8-ball" ? twoPlayers : threePlayers;
      const count = mode === "8-ball" ? 15 : 9;
      for (const random of [0, 0.5, 0.999]) {
        const state = createPoolGame(players, () => random);
        expect(state).toMatchObject({ mode, turnId: "Ada", isBreak: true });
        expect(ballNumbers(state)).toEqual(
          Array.from({ length: count + 1 }, (_, number) => number),
        );
        expect(state.balls[0]?.position).toEqual({ x: headSpot, y: middle });
        const rack = state.balls.slice(1);
        // Racked balls sit up to a tenth of a millimetre off their spots.
        const near = (a: number, b: number) => Math.abs(a - b) < 0.0002;
        expect(
          rack.filter(({ position }) => near(position.x, footSpot)),
        ).toEqual([
          expect.objectContaining(mode === "9-ball" ? { number: 1 } : {}),
        ]);
        if (mode === "8-ball") {
          const farthestX = Math.max(...rack.map(({ position }) => position.x));
          const farRow = rack
            .filter(({ position }) => near(position.x, farthestX))
            .sort((a, b) => a.position.y - b.position.y);
          expect(farRow).toHaveLength(5);
          expect(
            [farRow[0]?.number, farRow[4]?.number].map(
              (number) => Number(number) < 8,
            ),
          ).toEqual([random < 0.5, random >= 0.5]);
          const eight = rack.find(({ number }) => number === 8);
          expect(eight?.position.x).toBeCloseTo((footSpot + farthestX) / 2, 3);
          expect(eight?.position.y).toBeCloseTo(middle, 3);
        } else {
          expect(
            rack.find(({ number }) => number === 9)?.position.x,
          ).toBeCloseTo(
            (footSpot + Math.max(...rack.map(({ position }) => position.x))) /
              2,
            3,
          );
          expect(rack.find(({ number }) => number === 9)?.position.y).toBeCloseTo(
            middle,
            3,
          );
          expect(poolShotTargets(state)).toEqual([1]);
        }
        for (const [i, { position: a }] of state.balls.entries()) {
          for (const { position: b } of state.balls.slice(i + 1)) {
            expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(diameter);
          }
        }
      }
    },
  );

  it("accepts two to six distinct players", () => {
    expect(createPoolGame(["a", "b", "c", "d", "e", "f"]).mode).toBe("9-ball");
    expect(() => createPoolGame(["a"])).toThrow(RangeError);
    expect(() => createPoolGame(["a", "a"])).toThrow(RangeError);
    expect(() => createPoolGame(["a", "b", "c", "d", "e", "f", "g"])).toThrow(
      RangeError,
    );
  });

  it("allows only the breaker to place the cue behind the head string", () => {
    const state = createPoolGame(twoPlayers);
    const position = { x: headSpot - 0.1, y: middle + 0.1 };
    expect(placePoolCueBall(state, "Bea", position)).toBeNull();
    expect(
      placePoolCueBall(state, "Ada", { x: headSpot + 0.001, y: middle }),
    ).toBeNull();
    expect(
      placePoolCueBall(state, "Ada", position)?.balls[0]?.position,
    ).toEqual(position);
    expect(state.balls[0]?.position).toEqual({ x: headSpot, y: middle });
  });

  it("requires the incoming shooter to place a cue clear of balls and pockets", () => {
    const state = atTable([1, 8, 9]);
    expect(placePoolCueBall(state, "Ada", { x: 1.2, y: middle })).toBeNull();
    const afterFoul = resolve(state, rail(0));
    expect(afterFoul).toMatchObject({ ballInHand: true, turnId: "Bea" });
    expect(ballNumbers(afterFoul)).toEqual([1, 8, 9]);
    const blocked = { x: 0.34, y: middle };
    const open = { x: 1.2, y: middle };
    for (const position of [
      blocked,
      { x: -0.1, y: middle },
      { x: 0.03, y: 0.03 },
      { x: length / 2, y: ballRadius },
      { x: 1, y: width - ballRadius / 2 },
      { x: Number.NaN, y: middle },
    ]) {
      expect(placePoolCueBall(afterFoul, "Bea", position)).toBeNull();
    }
    expect(placePoolCueBall(afterFoul, "Ada", open)).toBeNull();
    const placed = placePoolCueBall(afterFoul, "Bea", open);
    expect(placed?.balls[0]?.position).toEqual(open);
    expect(placed?.ballInHand).toBe(true);
    if (!placed) throw new Error("Expected successful cue placement");
    expect(
      placePoolCueBall(placed, "Bea", { x: 1.5, y: middle })?.balls[0]
        ?.position,
    ).toEqual({ x: 1.5, y: middle });
    expect(ballNumbers(afterFoul)).toEqual([1, 8, 9]);
  });
});

describe("Pool fouls and breaks", () => {
  it("counts four distinct object balls reaching a rail after contact", () => {
    const state = createPoolGame(twoPlayers, () => 0);
    const legal = resolve(
      state,
      contact(1),
      rail(1),
      rail(2),
      rail(3),
      rail(4),
    );
    expect(legal).toMatchObject({
      turnId: "Bea",
      isBreak: false,
      ballInHand: false,
      lastShot: { fouls: [] },
    });
    const foul = resolve(
      state,
      rail(4),
      contact(1),
      rail(1),
      rail(2),
      rail(3),
      rail(3),
      rail(0),
    );
    expect(foul).toMatchObject({
      turnId: "Bea",
      isBreak: false,
      ballInHand: true,
      lastShot: { fouls: ["illegal-break"] },
    });
  });

  it("does not count a bank before contact for the ordinary rail rule", () => {
    const state = atTable([1, 8, 9], twoPlayers, "Ada");
    expect(resolve(state, rail(0), contact(1)).lastShot?.fouls).toEqual([
      "no-rail-or-pocket",
    ]);
    expect(resolve(state, contact(1), rail(0)).lastShot?.fouls).toEqual([]);
    expect(resolve(state, rail(0)).lastShot?.fouls).toEqual(["no-contact"]);
  });

  it("keeps ordinary balls pocketed on a scratch and leaves the group open", () => {
    const state = atTable([1, 8, 9]);
    const scratched = resolve(state, contact(1), pocket(1), pocket(0));
    expect(scratched).toMatchObject({
      solidsPlayerId: null,
      ballInHand: true,
      turnId: "Bea",
      lastShot: { pocketed: [1, 0], fouls: ["scratch"] },
    });
    expect(ballNumbers(scratched)).toEqual([8, 9]);
  });
});

describe("8-ball", () => {
  it("stays open on the break and assigns the first pocketed group on a later legal shot", () => {
    const state = createPoolGame(twoPlayers, () => 0);
    const afterBreak = resolve(state, contact(1), pocket(1));
    expect(afterBreak).toMatchObject({
      solidsPlayerId: null,
      ballInHand: false,
      isBreak: false,
      turnId: "Ada",
    });
    expect(poolShotTargets(afterBreak)).not.toContain(8);
    const assigned = resolve(afterBreak, contact(2), pocket(10), pocket(2));
    expect(assigned).toMatchObject({ turnId: "Ada", solidsPlayerId: "Bea" });
    expect(poolShotTargets(assigned)).toEqual([9, 11, 12, 13, 14, 15]);
    const passed = resolve(assigned, contact(9), pocket(3));
    expect(passed.turnId).toBe("Bea");
    expect(poolShotTargets(passed)).toEqual([4, 5, 6, 7]);
    const foul = resolve(passed, contact(9), rail(9));
    expect(foul).toMatchObject({
      turnId: "Ada",
      ballInHand: true,
      lastShot: { fouls: ["wrong-first-ball"] },
    });
  });

  it("spots the 8 on a break, including when the breaker scratches", () => {
    const state = createPoolGame(twoPlayers, () => 0);
    const legal = resolve(state, contact(1), pocket(8));
    expect(legal).toMatchObject({
      turnId: "Ada",
      winnerId: null,
      solidsPlayerId: null,
    });
    const spotted = legal.balls.find(({ number }) => number === 8);
    expect(spotted?.position.x).toBeGreaterThan(footSpot);
    expect(spotted?.position.y).toBe(middle);
    expect(
      legal.balls
        .filter(({ number }) => number !== 8)
        .every(
          ({ position }) =>
            spotted !== undefined &&
            Math.hypot(
              position.x - spotted.position.x,
              position.y - spotted.position.y,
            ) >= diameter,
        ),
    ).toBe(true);
    const foul = resolve(state, contact(1), pocket(8), pocket(0));
    expect(foul).toMatchObject({
      turnId: "Bea",
      winnerId: null,
      ballInHand: true,
    });
    expect(ballNumbers(foul)).toContain(8);
  });

  it("spots toward the head when the foot side of the string is blocked", () => {
    const state = createPoolGame(twoPlayers, () => 0);
    const settled = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12].map((number, index) =>
      createPoolBall(number, {
        x: footSpot + index * (diameter + 0.0000005),
        y: middle,
      }),
    );
    const after = resolvePoolShot(state, {
      balls: [createPoolBall(0, { x: headSpot, y: middle }), ...settled],
      events: [contact(1), pocket(8), pocket(13), pocket(14), pocket(15)],
    });
    expect(
      after.balls.find(({ number }) => number === 8)?.position.x,
    ).toBeCloseTo(footSpot - diameter, 5);
  });

  it("ends the rack on a legal 8 and rejects later turns", () => {
    const state = atTable([8, 9], twoPlayers, "Ada");
    expect(poolShotTargets(state)).toEqual([8]);
    const won = resolve(state, contact(8), pocket(8));
    expect(won).toMatchObject({
      winnerId: "Ada",
      turnId: null,
      ballInHand: false,
    });
    expect(poolShotTargets(won)).toEqual([]);
    expect(placePoolCueBall(won, "Ada", { x: 1, y: middle })).toBeNull();
    expect(() => resolve(won, contact(8))).toThrow("already complete");
  });

  it("allows the 8 on an open table when a group was already cleared", () => {
    const state = atTable([8, 9, 10]);
    expect(poolShotTargets(state)).toEqual([8, 9, 10]);
    expect(resolve(state, contact(8), pocket(8)).winnerId).toBe("Ada");
    expect(resolve(state, contact(9), pocket(8)).winnerId).toBe("Bea");
  });

  it("awards the rack to the opponent for an early or fouled 8", () => {
    const assigned = atTable([1, 8, 9], twoPlayers, "Ada");
    const open = { ...assigned, solidsPlayerId: null };
    const cleared = atTable([8, 9], twoPlayers, "Ada");
    const wrongFirst = resolve(open, contact(8), pocket(8));
    expect(ballNumbers(wrongFirst)).toEqual([0, 1, 9]);
    for (const lost of [
      resolve(assigned, contact(1), pocket(1), pocket(8)),
      wrongFirst,
      resolve(cleared, contact(8), pocket(8), pocket(0)),
    ]) {
      expect(lost).toMatchObject({
        winnerId: "Bea",
        turnId: null,
        ballInHand: false,
      });
    }
  });
});

describe("9-ball rotation", () => {
  it("rotates through all six seats and wraps to the breaker", () => {
    const players = ["Ada", "Bea", "Cal", "Dot", "Eve", "Fox"];
    let state = atTable([1, 9], players);
    for (const next of [...players.slice(1), "Ada"]) {
      state = resolve(state, contact(1), rail(1));
      expect(state.turnId).toBe(next);
      expect(state.ballInHand).toBe(false);
    }
  });

  it("keeps the shooter after a combination and advances the lowest target when pocketed", () => {
    const state = atTable([1, 2, 5, 9], threePlayers);
    const combination = resolve(state, contact(1), pocket(5));
    expect(combination.turnId).toBe("Ada");
    expect(poolShotTargets(combination)).toEqual([1]);
    const pot = resolve(combination, contact(1), pocket(1));
    expect(poolShotTargets(pot)).toEqual([2]);
    expect(pot.turnId).toBe("Ada");
  });

  it("wins on a legal combination or break that pockets the 9", () => {
    for (const state of [
      createPoolGame(threePlayers, () => 0),
      atTable([1, 9], threePlayers),
    ]) {
      const won = resolve(state, contact(1), pocket(9));
      expect(won).toMatchObject({ winnerId: "Ada", turnId: null });
      expect(ballNumbers(won)).not.toContain(9);
    }
  });

  it("spots a fouled 9 and gives the next player ball-in-hand", () => {
    const state = atTable([1, 2, 9], threePlayers);
    const wrong = resolve(state, contact(2), pocket(2), pocket(9));
    expect(wrong).toMatchObject({
      turnId: "Bea",
      winnerId: null,
      ballInHand: true,
      lastShot: { fouls: ["wrong-first-ball"] },
    });
    expect(ballNumbers(wrong)).toEqual([1, 9]);
    expect(wrong.balls.find(({ number }) => number === 9)?.position).toEqual({
      x: footSpot,
      y: middle,
    });
    const scratch = resolve(
      { ...state, turnId: "Cal" },
      contact(1),
      pocket(9),
      pocket(0),
    );
    expect(scratch.turnId).toBe("Ada");
    expect(scratch.ballInHand).toBe(true);
    expect(ballNumbers(scratch)).toEqual([1, 2, 9]);
  });
});

describe("playing a Pool shot", () => {
  const shot = {
    direction: { x: 1, y: 1 },
    power: 0.3,
    tipOffset: { x: 0, y: 0 },
  };
  const towardCorner = (ball: number) => ({
    ...atTable([ball], ball === 9 ? threePlayers : twoPlayers, "Ada"),
    balls: [
      createPoolBall(0, { x: length - 0.33, y: width - 0.33 }),
      createPoolBall(ball, { x: length - 0.13, y: width - 0.13 }),
    ],
  });

  it.each([8, 9])(
    "settles and wins a rack by physically pocketing the %i",
    (ball) => {
      const state = towardCorner(ball);
      const before = structuredClone(state);
      const won = playPoolShot(state, "Ada", shot);
      expect(won).toMatchObject({
        winnerId: "Ada",
        turnId: null,
        lastShot: { firstContact: ball, pocketed: [ball], fouls: [] },
        balls: [
          {
            number: 0,
            velocity: { x: 0, y: 0 },
            spin: { x: 0, y: 0, z: 0 },
          },
        ],
      });
      expect(state).toEqual(before);
      if (!won) throw new Error("Expected successful shot");
      expect(playPoolShot(won, "Ada", shot)).toBeNull();
    },
  );

  it("resolves legal physical breaks in both modes deterministically", () => {
    for (const players of [twoPlayers, threePlayers]) {
      const state = createPoolGame(players, () => 0.5);
      const breakShot = {
        ...shot,
        direction: { x: length / 2, y: state.mode === "8-ball" ? 0.054 : 0 },
        power: 1,
      };
      const after = playPoolShot(state, "Ada", breakShot);
      expect(after).toMatchObject({
        isBreak: false,
        solidsPlayerId: null,
        lastShot: {
          firstContact: expect.any(Number),
          fouls: [],
          pocketed: expect.any(Array),
        },
      });
      expect(playPoolShot(state, "Ada", breakShot)).toEqual(after);
    }
  });

  it("opens the rack on most square, full-power breaks", () => {
    let seed = 11;
    const random = () => {
      seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0;
      return seed / 2 ** 32;
    };
    let legal = 0;
    for (let rack = 0; rack < 40; rack++) {
      const state = createPoolGame(twoPlayers, random);
      const after = playPoolShot(state, "Ada", {
        ...shot,
        direction: { x: 1, y: (random() - 0.5) * 0.02 },
        power: 1,
      });
      if (after?.lastShot?.fouls.length === 0) legal++;
    }
    expect(legal).toBeGreaterThan(24);
  });

  it("gives ball-in-hand after a physical break spreads too few balls to rails", () => {
    const state = createPoolGame(twoPlayers, () => 0.5);
    const after = playPoolShot(state, "Ada", {
      ...shot,
      direction: { x: 1, y: 0 },
      power: 1,
    });
    expect(after).toMatchObject({
      isBreak: false,
      turnId: "Bea",
      ballInHand: true,
      lastShot: { fouls: ["illegal-break"], pocketed: [] },
    });
  });

  it("rejects invalid commands and requires a new placement after a real scratch", () => {
    const state = {
      ...atTable([1, 9], threePlayers),
      balls: [
        createPoolBall(0, { x: 0.21, y: 0.21 }),
        createPoolBall(1, { x: 1, y: middle }),
        createPoolBall(9, { x: 2, y: middle }),
      ],
    };
    expect(playPoolShot(state, "Bea", shot)).toBeNull();
    expect(playPoolShot(state, "Ada", { ...shot, power: Infinity })).toBeNull();
    expect(
      playPoolShot(state, "Ada", { ...shot, tipOffset: { x: 1, y: 1 } }),
    ).toBeNull();
    const after = playPoolShot(state, "Ada", {
      ...shot,
      direction: { x: -1, y: -1 },
    });
    expect(after).toMatchObject({
      turnId: "Bea",
      ballInHand: true,
      lastShot: { pocketed: [0], fouls: ["scratch", "no-contact"] },
    });
    if (!after) throw new Error("Expected successful shot");
    expect(playPoolShot(after, "Bea", shot)).toBeNull();
    const placed = placePoolCueBall(after, "Bea", { x: 0.8, y: middle });
    if (!placed) throw new Error("Expected successful cue placement");
    const played = playPoolShot(placed, "Bea", {
      ...shot,
      direction: { x: 1, y: 0 },
      power: 0.7,
    });
    expect(played?.lastShot?.firstContact).toBe(1);
    expect(played?.ballInHand).toBe(false);
  });
});
