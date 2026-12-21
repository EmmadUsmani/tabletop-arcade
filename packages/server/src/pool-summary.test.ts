import {
  createPoolGame,
  type PoolPhysicsEvent,
  type PoolState,
  poolShotSummarySchema,
  resolvePoolShot,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { summarizePoolShot } from "./pool-summary";

const seats = [
  { id: "rae", nickname: "Rae" },
  { id: "lee", nickname: "Lee" },
  { id: "iris", nickname: "Iris" },
];
const eightBall = createPoolGame(["rae", "lee"], () => 0.5);
const open = { ...eightBall, isBreak: false };
const assigned = { ...open, solidsPlayerId: "rae" };

function contact(number: number): PoolPhysicsEvent {
  return { type: "ball-contact", balls: [0, number], time: 0 };
}

function pocket(ball: number): PoolPhysicsEvent {
  return {
    type: "pocket",
    ball,
    pocket: "top-left",
    position: { x: 0, y: 0 },
    time: 1,
  };
}

function summarize(before: PoolState, ...events: PoolPhysicsEvent[]) {
  const removed = events.flatMap((event) =>
    event.type === "pocket" || event.type === "off-table" ? [event.ball] : [],
  );
  const after = resolvePoolShot(before, {
    balls: before.balls.filter(({ number }) => !removed.includes(number)),
    events,
  });
  return {
    after,
    summary: poolShotSummarySchema.parse(
      summarizePoolShot(before, after, seats, 4),
    ),
  };
}

describe("Pool shot summaries", () => {
  it("shows a clean pot and keeps the shooter at the table", () => {
    expect(summarize(assigned, contact(3), pocket(3)).summary).toEqual({
      revision: 4,
      shooter: "Rae",
      firstContact: { number: 3, legal: true },
      pocketed: [3],
      fouls: [],
      next: "Rae shoots again",
    });
  });

  it("keeps a legal first hit and reports every foul on a scratch", () => {
    expect(summarize(assigned, contact(3), pocket(0)).summary).toMatchObject({
      firstContact: { number: 3, legal: true },
      pocketed: [0],
      fouls: ["scratch", "no-rail-or-pocket"],
      next: "Ball in hand for Lee",
    });
  });

  it("marks a wrong first ball even when another ball is pocketed", () => {
    expect(summarize(assigned, contact(9), pocket(3)).summary).toMatchObject({
      firstContact: { number: 9, legal: false },
      pocketed: [3],
      fouls: ["wrong-first-ball"],
      next: "Ball in hand for Lee",
    });
  });

  it("names both groups when the open table is assigned", () => {
    expect(summarize(open, contact(9), pocket(9)).summary).toMatchObject({
      firstContact: { number: 9, legal: true },
      groups: "Lee is solids · Rae is stripes",
      next: "Rae shoots again",
    });
  });

  it("passes the turn after a legal shot without a pot", () => {
    expect(
      summarize(assigned, contact(3), {
        type: "cushion-contact",
        ball: 3,
        time: 1,
      }).summary,
    ).toMatchObject({ pocketed: [], fouls: [], next: "Lee’s turn" });
  });

  it("names the winner on a legal 8 and the loser on an early 8", () => {
    const cleared = {
      ...assigned,
      balls: assigned.balls.filter(({ number }) => number === 0 || number >= 8),
    };
    expect(summarize(cleared, contact(8), pocket(8)).summary).toMatchObject({
      firstContact: { number: 8, legal: true },
      pocketed: [8],
      fouls: [],
      next: "Rae wins on the 8",
    });
    expect(summarize(assigned, contact(3), pocket(8)).summary.next).toBe(
      "Rae loses on the 8 · Lee wins the rack",
    );
  });

  it("shows a legal combination win on the 9", () => {
    const state = createPoolGame(["rae", "lee", "iris"], () => 0.5);
    expect(summarize(state, contact(1), pocket(9)).summary).toMatchObject({
      firstContact: { number: 1, legal: true },
      pocketed: [9],
      next: "Rae wins on the 9",
    });
  });

  it("spots an escaped object ball and reports the foul without a pot", () => {
    const { after, summary } = summarize(
      assigned,
      contact(3),
      { type: "cushion-contact", ball: 3, time: 1 },
      { type: "off-table", ball: 3, time: 2 },
    );
    expect(after.balls.some(({ number }) => number === 3)).toBe(true);
    expect(summary).toMatchObject({
      pocketed: [],
      fouls: ["ball-off-table"],
      next: "Ball in hand for Lee",
    });
  });
});
