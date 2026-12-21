import type {
  BlackjackAction,
  BlackjackCard,
  CpuPersonality,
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
    ["cautious", 4, 8],
    ["balanced", 6, 14],
    ["bold", 11, 19],
  ] satisfies [CpuPersonality, number, number][])(
    "%s wagers vary across their whole-chip range",
    (personality, min, max) => {
      const range = Array.from({ length: max - min + 1 }, (_, index) =>
        cpuBet(personality, (index + 0.5) / (max - min + 1)),
      );
      expect(range).toEqual(
        Array.from({ length: max - min + 1 }, (_, index) => min + index),
      );
    },
  );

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
