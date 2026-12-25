import {
  type BlackjackCard,
  type BlackjackView,
  blackjackShoeSize,
  chipPieces,
  chipStaggerMs,
  tableOnArrival,
  tableSteps,
  transferPieces,
  wagerPieces,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { blackjackSounds } from "./blackjackSounds";
import { BlackjackUpdates } from "./blackjackUpdates";
import { cardLayout, sourceKey } from "./scenes/blackjackLayout";

type Player = BlackjackView["players"][number];
type Hand = Player["hands"][number];

function cards(...ranks: BlackjackCard["rank"][]): BlackjackCard[] {
  return ranks.map((rank) => ({ rank, suit: "hearts" }));
}

function hand(ranks: BlackjackCard["rank"][], options?: Partial<Hand>): Hand {
  return {
    cards: cards(...ranks),
    bet: 10,
    outcome: null,
    doubled: false,
    ...options,
  };
}

function player(id: string, chips: number, ...hands: Hand[]): Player {
  return { id, nickname: id, chips, hands };
}

function table(options: Partial<BlackjackView>): BlackjackView {
  return {
    revision: 0,
    change: null,
    phase: "playing",
    fastMotion: false,
    shoeShuffles: 0,
    shoeCards: blackjackShoeSize,
    discardedCards: 0,
    bettingPlayerId: null,
    round: 1,
    players: [],
    dealer: [],
    turn: null,
    standings: [],
    ...options,
  };
}

describe("blackjack table animations", () => {
  it("returns the stake and animates the rounded blackjack winnings from the tray", () => {
    const before = table({
      phase: "dealer",
      dealer: cards("K", "9"),
      players: [player("Rae", 93, hand(["A", "K"], { bet: 7 }))],
    });
    const after = {
      ...before,
      phase: "results" as const,
      players: [
        player("Rae", 111, hand(["A", "K"], { bet: 7, outcome: "blackjack" })),
      ],
    };
    const [payout] = tableSteps(before, after);
    expect(payout).toMatchObject({
      kind: "payout",
      transfers: [
        { from: "wager", to: "stack", amount: 7 },
        { from: "tray", to: "stack", amount: 11 },
      ],
    });
    expect(payout?.after.players).toEqual(after.players);
    if (!payout) throw new Error("Missing payout step");
    expect(
      payout.transfers.map((move) => transferPieces(move, before)),
    ).toEqual([
      [1, 1, 5],
      [5, 5, 1],
    ]);
    expect(payout.duration).toBe(480 + 5 * chipStaggerMs);
  });

  it("models the full chip amount and keeps both halves of a doubled wager", () => {
    expect(chipPieces(9)).toEqual([5, 1, 1, 1, 1]);
    expect(chipPieces(0)).toEqual([]);
    expect(chipPieces(-25)).toEqual([]);
    expect(chipPieces(15789).reduce((sum, value) => sum + value, 0)).toBe(
      15789,
    );
    expect(wagerPieces(18, true)).toEqual([5, 1, 1, 1, 1, 5, 1, 1, 1, 1]);
  });

  it("clears the prior discards at a shuffle before the new opening deal", () => {
    const before = table({
      phase: "betting",
      round: 8,
      shoeCards: 77,
      discardedCards: 235,
      shoeShuffles: 1,
      players: [player("Rae", 150)],
    });
    const after = table({
      round: 8,
      shoeCards: 308,
      shoeShuffles: 2,
      dealer: [...cards("9"), null],
      players: [player("Rae", 140, hand(["7", "8"]))],
    });
    const [, shuffle, deal] = tableSteps(before, after);
    expect(shuffle?.before).toMatchObject({
      shoeCards: 77,
      discardedCards: 235,
    });
    expect(shuffle?.after).toMatchObject({ shoeCards: 312, discardedCards: 0 });
    expect(deal?.after).toMatchObject({ shoeCards: 308, discardedCards: 0 });
  });

  it("opens with a covered hole card, then reveals dealer blackjack before paying a push", () => {
    const before = table({
      phase: "betting",
      players: [player("Lee", 90, hand([])), player("Rae", 100)],
    });
    const dealt = table({
      phase: "dealer",
      revision: 1,
      shoeShuffles: 1,
      shoeCards: blackjackShoeSize - 6,
      dealer: [...cards("A"), null],
      players: [
        player("Lee", 90, hand(["A", "Q"])),
        player("Rae", 90, hand(["8", "9"])),
      ],
    });
    const revealed = { ...dealt, dealer: cards("A", "K") };
    const after = table({
      phase: "results",
      revision: 1,
      shoeShuffles: 1,
      shoeCards: blackjackShoeSize - 6,
      dealer: cards("A", "K"),
      players: [
        player("Lee", 100, hand(["A", "Q"], { outcome: "push" })),
        player("Rae", 90, hand(["8", "9"], { outcome: "loss" })),
      ],
    });

    const steps = [
      ...tableSteps(before, dealt),
      ...tableSteps(dealt, revealed),
      ...tableSteps(revealed, after),
      ...tableSteps(after, { ...after, phase: "clearing", discardedCards: 6 }),
    ];
    expect(steps.map(({ kind }) => kind)).toEqual([
      "bet",
      "shuffle",
      "deal",
      "blackjack",
      "reveal",
      "blackjack",
      "push",
      "collect",
      "discard",
    ]);
    expect(steps[2]?.after.dealer).toEqual([...cards("A"), null]);
    expect(steps[2]?.before.shoeCards).toBe(blackjackShoeSize);
    expect(steps[2]?.after.shoeCards).toBe(blackjackShoeSize - 6);
    expect(steps[4]?.after.shoeCards).toBe(blackjackShoeSize - 6);
    expect(steps.at(-1)?.before.discardedCards).toBe(0);
    expect(steps.at(-1)?.after.discardedCards).toBe(6);
    expect(steps[4]?.after.dealer).toEqual(after.dealer);
    expect(steps[6]?.transfers).toMatchObject([
      { from: "wager", to: "stack", amount: 10 },
    ]);
    expect(steps[7]?.transfers).toMatchObject([
      { from: "wager", to: "tray", amount: 10 },
    ]);
    expect(steps.at(-1)?.after.players).toEqual(after.players);
    expect(before.players[1]?.hands).toEqual([]);

    const deal = steps[2];
    const reveal = steps[4];
    if (!deal || !reveal) throw new Error("Missing card animation");
    const cues = blackjackSounds(deal);
    expect(
      cues.filter(({ clip }) => clip === "slide").map(({ at }) => at),
    ).toEqual([0, 130, 260, 390, 520, 650]);
    expect(
      cues.filter(({ clip }) => clip === "flip").map(({ at }) => at),
    ).toEqual([210, 340, 470, 600, 730]);
    expect(blackjackSounds(reveal)).toEqual([{ clip: "flip", at: 186 }]);
  });

  it("moves split cards by slot even when the six-deck shoe dealt identical cards", () => {
    const before = table({
      players: [player("Rae", 80, hand(["8", "8"]), hand(["8", "9"]))],
      dealer: [...cards("6"), null],
      shoeCards: 306,
    });
    const after = {
      ...before,
      revision: 1,
      shoeCards: 304,
      change: {
        type: "action",
        action: "split",
        playerId: "Rae",
        handIndex: 0,
      },
      players: [
        player("Rae", 70, hand(["8", "3"]), hand(["8", "2"]), hand(["8", "9"])),
      ],
    } satisfies BlackjackView;

    const [split, firstDeal, secondDeal] = tableSteps(before, after);
    expect(split?.kind).toBe("split");
    if (!split) throw new Error("Missing split step");
    expect(
      cardLayout(split.after, "Rae").map((pose) => sourceKey(pose, split)),
    ).toEqual([
      "Rae:0:0",
      "Rae:0:1",
      "Rae:1:0",
      "Rae:1:1",
      "dealer:0",
      "dealer:1",
    ]);
    expect(split.transfers).toMatchObject([
      { hand: { handIndex: 1 }, amount: 10 },
    ]);
    expect(
      firstDeal?.after.players[0]?.hands.map(({ cards }) => cards.length),
    ).toEqual([2, 1, 2]);
    expect(secondDeal?.after.players).toEqual(after.players);
    expect(
      [split, firstDeal, secondDeal].map((step) => step?.after.shoeCards),
    ).toEqual([306, 305, 304]);
  });

  it("keeps a doubled card sideways and clears cards after final payouts", () => {
    const before = table({
      round: 5,
      dealer: [...cards("6"), null],
      players: [
        player("Rae", 90, hand(["2", "9"])),
        player("Lee", 90, hand(["7", "10"])),
      ],
    });
    const doubled = table({
      revision: 1,
      change: {
        type: "action",
        action: "double",
        playerId: "Rae",
        handIndex: 0,
      },
      round: 5,
      phase: "dealer",
      dealer: [...cards("6"), null],
      players: [
        player("Rae", 80, hand(["2", "9", "K"], { doubled: true, bet: 20 })),
        player("Lee", 90, hand(["7", "10"])),
      ],
    });
    const revealed = { ...doubled, change: null, dealer: cards("6", "6") };
    const drawn = { ...revealed, dealer: cards("6", "6", "Q") };
    const after = table({
      round: 5,
      phase: "results",
      dealer: cards("6", "6", "Q"),
      players: [
        player(
          "Rae",
          120,
          hand(["2", "9", "K"], { doubled: true, bet: 20, outcome: "win" }),
        ),
        player("Lee", 110, hand(["7", "10"], { outcome: "win" })),
      ],
      standings: [{ playerId: "Rae", chips: 120, place: 1 }],
    });

    const steps = [
      ...tableSteps(before, doubled),
      ...tableSteps(doubled, revealed),
      ...tableSteps(revealed, drawn),
      ...tableSteps(drawn, after),
      ...tableSteps(after, { ...after, phase: "clearing" }),
    ];
    expect(steps.map(({ kind }) => kind)).toEqual([
      "double",
      "reveal",
      "dealer-hit",
      "bust",
      "payout",
      "payout",
      "discard",
    ]);
    const double = steps[0];
    if (!double) throw new Error("Missing double step");
    expect(
      cardLayout(double.after, "Rae").find(
        ({ key }) => key === "Rae:0:2",
      )?.turn,
    ).toBe(Math.PI / 2);
    expect(steps[4]?.transfers).toMatchObject([
      { from: "wager", to: "stack", amount: 20 },
      { from: "tray", to: "stack", amount: 20 },
    ]);
    const swept = steps.at(-1);
    expect(swept?.before.players).toEqual(after.players);
    expect(swept?.after.phase).toBe("clearing");
    const finished = { ...after, phase: "finished" } as const;
    expect(cardLayout(tableOnArrival(finished), "Rae")).toEqual([]);
    expect(tableOnArrival(finished).standings).toEqual(after.standings);
  });

  it("feeds every revision in sequence and starts fresh subscribers at the latest view", () => {
    const updates = new BlackjackUpdates(table({ revision: 1 }));
    const revisions: number[] = [];
    const unsubscribe = updates.subscribe(({ revision }) =>
      revisions.push(revision),
    );
    for (const revision of [2, 3, 3, 4, 3, 5])
      updates.publish(table({ revision }));
    unsubscribe();
    updates.publish(table({ revision: 6 }));
    expect(revisions).toEqual([2, 3, 4, 5]);
    expect(updates.current.revision).toBe(6);
  });
});
