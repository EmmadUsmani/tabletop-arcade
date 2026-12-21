import {
  type BlackjackAction,
  type BlackjackCard,
  blackjackMaxBet,
  type CpuPersonality,
} from "@tabletop-arcade/shared";
import { describe, expect, it } from "vitest";
import { cpuAction, cpuBet } from "./blackjack-cpu";

type Rank = BlackjackCard["rank"];
const card = (rank: Rank): BlackjackCard => ({ rank, suit: "clubs" });
const hitOrStand: BlackjackAction[] = ["hit", "stand"];
const canDouble: BlackjackAction[] = [...hitOrStand, "double"];
const canSplit: BlackjackAction[] = [...canDouble, "split"];

describe("blackjack CPU personalities", () => {
  it.each([
    ["cautious", 4, 8, 1],
    ["balanced", 6, 14, 10],
    ["bold", 11, 19, 15],
  ] satisfies [CpuPersonality, number, number, number][])(
    "%s keeps its usual wager range when tied and uses its personality when ahead",
    (personality, min, max, narrowLeadBet) => {
      const rival = { chips: 100, bet: 0 };
      const range = Array.from({ length: max - min + 1 }, (_, index) =>
        cpuBet(
          personality,
          { chips: 100, rival, handsLeft: 5 },
          (index + 0.5) / (max - min + 1),
        ),
      );
      expect(range).toEqual(
        Array.from({ length: max - min + 1 }, (_, index) => min + index),
      );
      for (const handsLeft of [3, 1]) {
        expect(cpuBet(personality, { chips: 102, rival, handsLeft }, 0.5)).toBe(
          narrowLeadBet,
        );
        expect(
          cpuBet(personality, { chips: 300, rival, handsLeft }, 0.999),
        ).toBe(max);
      }
    },
  );

  it.each([
    ["cautious", 22],
    ["balanced", 31],
    ["bold", 42],
  ] satisfies [CpuPersonality, number][])(
    "%s increases its wager with the chip gap and the approaching finish",
    (personality, lateBet) => {
      const rival = { chips: 100, bet: 0 };
      const bet = (chips: number, handsLeft: number, roll = 0.5) =>
        cpuBet(personality, { chips, rival, handsLeft }, roll);

      expect(bet(60, 2)).toBe(lateBet);
      expect(bet(60, 5)).toBeLessThan(lateBet);
      expect(bet(80, 2)).toBeLessThan(lateBet);
      expect(bet(60, 2, 0)).toBeLessThan(lateBet);
      expect(bet(60, 2, 0.999)).toBeGreaterThan(lateBet);
      expect(bet(-1000, 5)).toBe(blackjackMaxBet);
    },
  );

  it.each(["cautious", "balanced", "bold"] as const)(
    "%s bets for an outright lead on the final hand up to the table limit",
    (personality) => {
      const rival = { chips: 60, bet: 12 };
      for (const roll of [0, 0.999]) {
        expect(
          cpuBet(personality, { chips: 59, rival, handsLeft: 1 }, roll),
        ).toBe(2);
        expect(
          cpuBet(personality, { chips: -10, rival, handsLeft: 1 }, roll),
        ).toBe(71);
        expect(
          cpuBet(personality, { chips: -80, rival, handsLeft: 1 }, roll),
        ).toBe(blackjackMaxBet);
      }
    },
  );

  it("lets a cautious leader match a small chaser wager when the lead allows it", () => {
    const bet = (lead: number, wager: number) =>
      cpuBet(
        "cautious",
        { chips: 100 + lead, rival: { chips: 100, bet: wager }, handsLeft: 1 },
        0,
      );

    expect(bet(17, 8)).toBe(8);
    expect(bet(16, 8)).toBe(7);
    expect(bet(20, 18)).toBe(1);
    expect(bet(150, 100)).toBe(8);
  });

  it("uses the personality's usual bet when there are no opponents", () => {
    expect(cpuBet("balanced", { chips: -40, handsLeft: 1 }, 0.5)).toBe(10);
  });

  it.each([
    [["10", "6"], "6", hitOrStand, "stand"],
    [["10", "6"], "7", hitOrStand, "hit"],
    [["10", "2"], "3", canDouble, "hit"],
    [["5", "4"], "3", canDouble, "double"],
    [["5", "6"], "A", canDouble, "hit"],
    [["A", "7"], "2", canDouble, "stand"],
    [["A", "7"], "3", canDouble, "double"],
    [["A", "7"], "3", hitOrStand, "stand"],
    [["A", "7"], "9", canDouble, "hit"],
    [["A", "3"], "4", canDouble, "hit"],
    [["A", "3"], "5", canDouble, "double"],
    [["A", "A"], "5", canDouble, "hit"],
    [["A", "A"], "A", canSplit, "split"],
    [["8", "8"], "10", canSplit, "split"],
    [["9", "9"], "8", canSplit, "split"],
    [["9", "9"], "7", canSplit, "stand"],
    [["J", "Q"], "6", canSplit, "stand"],
  ] satisfies [Rank[], Rank, BlackjackAction[], BlackjackAction][])(
    "plays %j against %s with %j using basic strategy",
    (ranks, dealer, actions, expected) => {
      for (const personality of ["cautious", "balanced", "bold"] as const) {
        expect(
          cpuAction(personality, ranks.map(card), card(dealer), actions, 0.5),
        ).toBe(expected);
      }
    },
  );

  it.each([
    ["cautious", ["6", "5"], "6", canDouble, "double", "hit", 0.12],
    ["cautious", ["A", "7"], "6", canDouble, "double", "stand", 0.12],
    ["cautious", ["10", "5"], "10", canDouble, "hit", "stand", 0.12],
    ["balanced", ["10", "6"], "10", canDouble, "hit", "stand", 0.08],
    ["bold", ["10", "2"], "5", canDouble, "stand", "hit", 0.16],
    ["bold", ["7", "3"], "10", canDouble, "hit", "double", 0.16],
  ] satisfies [
    CpuPersonality,
    Rank[],
    Rank,
    BlackjackAction[],
    BlackjackAction,
    BlackjackAction,
    number,
  ][])(
    "%s occasionally misplays %j against %s",
    (personality, ranks, dealer, actions, usual, mistake, chance) => {
      const cards = ranks.map(card);
      expect(cpuAction(personality, cards, card(dealer), actions, chance)).toBe(
        usual,
      );
      expect(
        cpuAction(personality, cards, card(dealer), actions, chance - 0.01),
      ).toBe(mistake);
    },
  );

  it("keeps clear decisions and respects available actions on a mistake roll", () => {
    expect(
      cpuAction("bold", [card("7"), card("3")], card("10"), hitOrStand, 0),
    ).toBe("hit");
    expect(
      cpuAction("cautious", [card("8"), card("8")], card("10"), canSplit, 0),
    ).toBe("split");
    expect(
      cpuAction("bold", [card("10"), card("K")], card("5"), canSplit, 0),
    ).toBe("stand");
  });
});
