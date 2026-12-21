import { describe, expect, it } from "vitest";
import {
  type BlackjackCard,
  BlackjackGame,
  BlackjackShoe,
  blackjackTotal,
  rankBlackjackPlayers,
} from "./blackjack";
import { blackjackHandCounts, blackjackSeatCount } from "./rooms";

type Rank = BlackjackCard["rank"];

function card(rank: Rank): BlackjackCard {
  return { rank, suit: "clubs" };
}

function gameWith(cards: Rank[], ids = ["a"]) {
  let drawn = 0;
  return new BlackjackGame(ids, 5, {
    startRound() {},
    draw() {
      const rank = cards[drawn++];
      if (!rank) throw new Error("Test deal exhausted");
      return card(rank);
    },
  });
}

describe("blackjack cards", () => {
  it.each<{ ranks: Rank[]; total: number; soft: boolean }>([
    { ranks: [], total: 0, soft: false },
    { ranks: ["K", "Q", "J"], total: 30, soft: false },
    { ranks: ["A", "A", "5"], total: 17, soft: true },
    { ranks: ["A", "A", "5", "K"], total: 17, soft: false },
    { ranks: ["A", "A", "9"], total: 21, soft: true },
    { ranks: ["A", "A", "A", "9"], total: 12, soft: false },
    { ranks: ["A", "K", "K", "A"], total: 22, soft: false },
  ])("scores $ranks as $total with soft=$soft", ({ ranks, total, soft }) => {
    expect(blackjackTotal(ranks.map(card))).toEqual({ total, soft });
  });

  it("shuffles six copies of all 52 cards without replacing draws", () => {
    const inOrder = new BlackjackShoe(() => 0.9999);
    const shuffled = new BlackjackShoe(() => 0);
    const cards = Array.from({ length: 312 }, () => shuffled.draw());
    const counts = new Map<string, number>();
    for (const { suit, rank } of cards) {
      const key = `${suit} ${rank}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    expect(cards[0]).not.toEqual(inOrder.draw());
    expect(counts.size).toBe(52);
    expect([...counts.values()]).toEqual(Array(52).fill(6));
    expect(() => shuffled.draw()).toThrow("Blackjack shoe exhausted");
  });

  it("deals scripted opening cards in order using copies from the six decks", () => {
    const opening = [card("8"), card("A"), card("8")];
    const shoe = new BlackjackShoe(() => 0.5, opening);
    shoe.startRound();
    const actualOpening = opening.map(() => shoe.draw());
    const rest = Array.from({ length: 312 - opening.length }, () =>
      shoe.draw(),
    );
    expect(actualOpening).toEqual(opening);
    expect(
      rest.filter(({ rank, suit }) => rank === "8" && suit === "clubs"),
    ).toHaveLength(4);
    expect(
      () => new BlackjackShoe(() => 0.5, Array(7).fill(card("8"))),
    ).toThrow("Opening cards must fit in the shoe");
  });

  it("reshuffles at the next round when fewer than 78 cards remain", () => {
    const shoe = new BlackjackShoe(() => 0.9999);
    expect(shoe.shuffleCount).toBe(1);
    shoe.startRound();
    const first = shoe.draw();
    for (let index = 1; index < 235; index += 1) shoe.draw();
    shoe.startRound();
    expect(shoe.shuffleCount).toBe(2);
    expect(shoe.draw()).toEqual(first);
  });

  it("keeps the shoe between rounds and recycles only earlier discards if empty", () => {
    const shoe = new BlackjackShoe(() => 0.9999);
    shoe.startRound();
    const prior = Array.from({ length: 234 }, () => shoe.draw());
    shoe.startRound();
    const current = Array.from({ length: 78 }, () => shoe.draw());
    expect(shoe.shuffleCount).toBe(1);
    expect(new Set([...prior, ...current]).size).toBe(312);
    expect(current.at(-1)).toEqual(card("A"));
    const recycled = shoe.draw();
    expect(shoe.shuffleCount).toBe(2);
    expect(prior).toContain(recycled);
    expect(current).not.toContain(recycled);
  });
});

describe("blackjack betting and turns", () => {
  it("requires distinct seats and supports a seven-player opening deal", () => {
    const seats = Array.from({ length: blackjackSeatCount }, (_, index) =>
      String(index + 1),
    );
    expect(() => new BlackjackGame([], 5)).toThrow();
    expect(() => new BlackjackGame(["a", "a"], 5)).toThrow();
    expect(() => new BlackjackGame([...seats, "extra"], 5)).toThrow();

    const game = gameWith(Array(16).fill("8"), seats);
    for (const id of seats) expect(game.placeBet(id, 2)).toBe(true);
    expect(
      game.snapshot.players.map((player) => player.hands[0]?.cards),
    ).toEqual(seats.map(() => [card("8"), card("8")]));
    expect(game.snapshot.dealer).toEqual([card("8"), card("8")]);
  });

  it("accepts one whole 1–100 chip bet per seat and deals in seat order", () => {
    const game = gameWith(
      ["2", "7", "9", "3", "8", "7", "6", "10", "5"],
      ["a", "b"],
    );
    for (const invalidBet of [-2, 0, 1.5, 100.5, 101, NaN, Infinity]) {
      expect(game.placeBet("a", invalidBet)).toBe(false);
    }
    expect(game.placeBet("other", 2)).toBe(false);
    expect(game.act("a", "hit")).toBe(false);
    expect(game.nextRound()).toBe(false);

    expect(game.placeBet("b", 100)).toBe(true);
    expect(game.placeBet("b", 2)).toBe(false);
    expect(game.snapshot.phase).toBe("betting");
    expect(game.snapshot.players.map((player) => player.chips)).toEqual([
      100, 0,
    ]);
    expect(game.snapshot.dealer).toEqual([]);
    expect(game.placeBet("a", 1)).toBe(true);

    expect(game.snapshot.phase).toBe("playing");
    expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 0 });
    expect(
      game.snapshot.players.map((player) => player.hands[0]?.cards),
    ).toEqual([
      [card("2"), card("3")],
      [card("7"), card("8")],
    ]);
    expect(game.snapshot.dealer).toEqual([card("9"), card("7")]);
    expect(game.availableActions).toEqual(["hit", "stand", "double"]);
    const opening = game.snapshot;
    expect(game.act("b", "hit")).toBe(false);
    expect(game.act("a", "split")).toBe(false);
    expect(game.placeBet("a", 2)).toBe(false);
    expect(game.snapshot).toEqual(opening);

    expect(game.act("a", "hit")).toBe(true);
    expect(game.availableActions).toEqual(["hit", "stand"]);
    expect(game.act("a", "double")).toBe(false);
    expect(game.act("a", "hit")).toBe(true);
    expect(game.snapshot.turn).toEqual({ seatIndex: 1, handIndex: 0 });
    expect(game.act("b", "stand")).toBe(true);
    expect(
      game.snapshot.players.map((player) => player.hands[0]?.outcome),
    ).toEqual(["push", "loss"]);
    expect(game.snapshot.players.map((player) => player.chips)).toEqual([
      100, 0,
    ]);
    expect(game.availableActions).toEqual([]);
    expect(game.act("b", "stand")).toBe(false);
  });

  it("returns an independent snapshot of the authoritative state", () => {
    const game = gameWith(["8", "10", "8", "7"]);
    game.placeBet("a", 2);
    const copy = game.snapshot;
    const player = copy.players[0];
    const hand = player?.hands[0];
    if (!player || !hand) throw new Error("Missing dealt test hand");
    player.chips = 999;
    hand.cards.length = 0;
    copy.dealer.pop();
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 98,
      hands: [{ cards: [card("8"), card("8")] }],
    });
    expect(game.snapshot.dealer).toEqual([card("10"), card("7")]);
  });
});

describe("blackjack dealer play and settlement", () => {
  it("draws on soft 16 and stands on soft 17", () => {
    const game = gameWith(["K", "A", "8", "5", "A"]);
    game.placeBet("a", 10);
    game.act("a", "stand");
    expect(game.snapshot.dealer.map(({ rank }) => rank)).toEqual([
      "A",
      "5",
      "A",
    ]);
    expect(blackjackTotal(game.snapshot.dealer)).toEqual({
      total: 17,
      soft: true,
    });
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 110,
      hands: [{ outcome: "win" }],
    });
  });

  it("settles dealer blackjack immediately and pushes player blackjack", () => {
    const game = gameWith(["A", "10", "K", "J", "9", "A"], ["a", "b"]);
    game.placeBet("a", 5);
    game.placeBet("b", 7);
    expect(game.snapshot.phase).toBe("round_over");
    expect(game.snapshot.turn).toBeNull();
    expect(game.snapshot.players).toMatchObject([
      { chips: 100, hands: [{ outcome: "push" }] },
      { chips: 93, hands: [{ outcome: "loss" }] },
    ]);
  });

  it.each([
    { bet: 1, winnings: 2 },
    { bet: 2, winnings: 3 },
    { bet: 5, winnings: 8 },
    { bet: 7, winnings: 11 },
  ])(
    "pays $winnings on a $bet-chip blackjack against a dealer's drawn 21",
    ({ bet, winnings }) => {
      const game = gameWith(["A", "10", "6", "K", "10", "5", "Q"], ["a", "b"]);
      game.placeBet("a", bet);
      game.placeBet("b", bet);
      expect(game.snapshot.turn).toEqual({ seatIndex: 1, handIndex: 0 });
      game.act("b", "stand");
      expect(blackjackTotal(game.snapshot.dealer).total).toBe(21);
      expect(game.snapshot.players).toMatchObject([
        { chips: 100 + winnings, hands: [{ outcome: "blackjack" }] },
        { chips: 100 - bet, hands: [{ outcome: "loss" }] },
      ]);
    },
  );

  it("finishes without dealer draws when every player has busted", () => {
    const game = gameWith(["K", "5", "2", "6", "Q"]);
    game.placeBet("a", 10);
    game.act("a", "hit");
    expect(game.snapshot.dealer).toHaveLength(2);
    expect(game.snapshot.phase).toBe("round_over");
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 90,
      hands: [{ outcome: "loss" }],
    });
  });

  it("keeps an earlier bust as a loss if the dealer also busts", () => {
    const game = gameWith(["K", "9", "5", "2", "9", "8", "Q", "K"], ["a", "b"]);
    game.placeBet("a", 10);
    game.placeBet("b", 10);
    game.act("a", "hit");
    game.act("b", "stand");
    expect(blackjackTotal(game.snapshot.dealer).total).toBe(23);
    expect(game.snapshot.players).toMatchObject([
      { chips: 90, hands: [{ outcome: "loss" }] },
      { chips: 110, hands: [{ outcome: "win" }] },
    ]);
  });
});

describe("blackjack doubles and splits", () => {
  it("doubles a soft hand beyond its balance, deals one card and ends the turn", () => {
    const game = gameWith(["A", "6", "2", "10", "5", "10"]);
    game.placeBet("a", 100);
    expect(game.snapshot.players[0]?.chips).toBe(0);
    expect(game.act("a", "double")).toBe(true);
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 300,
      hands: [
        {
          cards: [card("A"), card("2"), card("5")],
          bet: 200,
          doubled: true,
          outcome: "win",
        },
      ],
    });
    expect(game.snapshot.turn).toBeNull();
  });

  it("charges and settles each odd split wager and caps re-splitting at four hands", () => {
    const game = gameWith([
      "8",
      "10",
      "8",
      "7",
      "8",
      "3",
      "8",
      "2",
      "8",
      "3",
      "K",
    ]);
    game.placeBet("a", 7);
    for (let index = 0; index < 3; index += 1) {
      expect(game.act("a", "split")).toBe(true);
      expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 0 });
    }
    expect(game.snapshot.players[0]?.chips).toBe(72);
    expect(game.availableActions).not.toContain("split");
    expect(game.act("a", "split")).toBe(false);
    expect(game.act("a", "stand")).toBe(true);
    expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 1 });
    expect(game.act("a", "double")).toBe(true);
    expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 2 });
    expect(game.act("a", "stand")).toBe(true);
    expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 3 });
    expect(game.act("a", "stand")).toBe(true);
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 93,
      hands: [
        { bet: 7, outcome: "loss" },
        { cards: [card("8"), card("3"), card("K")], bet: 14, outcome: "win" },
        { bet: 7, outcome: "loss" },
        { bet: 7, outcome: "loss" },
      ],
    });
  });

  it("splits equal-value faces and pays even money for split 21", () => {
    const game = gameWith(["J", "10", "K", "8", "A", "7"]);
    game.placeBet("a", 10);
    expect(game.act("a", "split")).toBe(true);
    expect(game.snapshot.turn).toEqual({ seatIndex: 0, handIndex: 1 });
    expect(game.act("a", "stand")).toBe(true);
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 100,
      hands: [{ outcome: "win" }, { outcome: "loss" }],
    });
  });

  it("allows play on split aces and debits the new stake below zero", () => {
    const game = gameWith(["A", "10", "A", "7", "6", "9", "2"]);
    game.placeBet("a", 100);
    expect(game.act("a", "split")).toBe(true);
    expect(game.snapshot.players[0]?.chips).toBe(-100);
    expect(game.act("a", "hit")).toBe(true);
    game.act("a", "stand");
    game.act("a", "stand");
    expect(game.snapshot.players[0]).toMatchObject({
      chips: 300,
      hands: [{ outcome: "win" }, { outcome: "win" }],
    });
  });
});

describe("blackjack games", () => {
  it("ranks live balances with shared places and a stable order for ties", () => {
    const players = [
      { id: "a", chips: -8 },
      { id: "b", chips: 100 },
      { id: "c", chips: 100 },
      { id: "d", chips: 0 },
    ];
    expect(rankBlackjackPlayers(players)).toEqual([
      { player: players[1], place: 1 },
      { player: players[2], place: 1 },
      { player: players[3], place: 3 },
      { player: players[0], place: 4 },
    ]);
    expect(players.map(({ id }) => id)).toEqual(["a", "b", "c", "d"]);
  });

  it("runs a full table of 20 rounds with a six-deck shoe", () => {
    const ids = Array.from({ length: blackjackSeatCount }, (_, i) => String(i));
    const game = new BlackjackGame(ids, 20, new BlackjackShoe(() => 0.5));
    expect(game.shoeShuffles).toBe(0);

    for (let round = 1; round <= 20; round += 1) {
      for (const id of ids) expect(game.placeBet(id, 100)).toBe(true);
      if (round === 1) expect(game.shoeShuffles).toBe(1);
      for (let draws = 0; draws < 312; draws += 1) {
        const turn = game.snapshot.turn;
        if (!turn) break;
        const id = ids[turn.seatIndex];
        if (id === undefined) throw new Error("Missing active test seat");
        const action = game.availableActions.includes("split")
          ? "split"
          : "hit";
        expect(game.act(id, action)).toBe(true);
      }
      expect(game.snapshot.turn).toBeNull();
      expect(game.nextRound()).toBe(round < 20);
    }
    expect(game.snapshot.phase).toBe("finished");
    expect(game.snapshot.standings).toHaveLength(blackjackSeatCount);
    expect(game.shoeShuffles).toBeGreaterThan(1);
  });

  it.each(blackjackHandCounts)(
    "settles %i rounds, carries negative chips and gives tied leaders the same rank",
    (handCount) => {
      const deal: Rank[] = ["8", "10", "K", "10", "10", "10", "Q", "9"];
      let drawn = 0;
      let shoeRounds = 0;
      const game = new BlackjackGame(["c", "a", "b"], handCount, {
        startRound() {
          drawn = 0;
          shoeRounds += 1;
        },
        draw() {
          const rank = deal[drawn++];
          if (!rank) throw new Error("Test deal exhausted");
          return card(rank);
        },
      });

      for (let round = 1; round <= handCount; round += 1) {
        expect(game.snapshot).toMatchObject({
          phase: "betting",
          round,
          dealer: [],
        });
        expect(
          game.snapshot.players.every((seat) => seat.hands.length === 0),
        ).toBe(true);
        expect(game.placeBet("c", 100)).toBe(true);
        expect(game.placeBet("a", 2)).toBe(true);
        expect(game.placeBet("b", 2)).toBe(true);
        for (const id of ["c", "a", "b"])
          expect(game.act(id, "stand")).toBe(true);
        if (round < handCount) {
          expect(game.snapshot).toMatchObject({
            phase: "round_over",
            standings: [],
          });
          expect(game.nextRound()).toBe(true);
        }
      }

      expect(shoeRounds).toBe(handCount);
      expect(game.snapshot).toMatchObject({
        phase: "finished",
        round: handCount,
        standings: [
          { playerId: "a", chips: 100 + handCount * 2, place: 1 },
          { playerId: "b", chips: 100 + handCount * 2, place: 1 },
          { playerId: "c", chips: 100 - handCount * 100, place: 3 },
        ],
      });
      expect(game.nextRound()).toBe(false);
      expect(game.placeBet("c", 100)).toBe(false);
    },
  );
});
