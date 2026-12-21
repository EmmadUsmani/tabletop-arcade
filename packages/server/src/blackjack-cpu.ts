import {
  type BlackjackAction,
  type BlackjackCard,
  blackjackMaxBet,
  blackjackMinBet,
  blackjackTotal,
  type CpuPersonality,
} from "@tabletop-arcade/shared";

const mediumProfiles = {
  cautious: { minBet: 4, maxBet: 8, chaseRate: 0.55, mistakeChance: 0.12 },
  balanced: { minBet: 6, maxBet: 14, chaseRate: 0.75, mistakeChance: 0.08 },
  bold: { minBet: 11, maxBet: 19, chaseRate: 0.95, mistakeChance: 0.16 },
} satisfies Record<
  CpuPersonality,
  { minBet: number; maxBet: number; chaseRate: number; mistakeChance: number }
>;

export function cpuBet(
  personality: CpuPersonality,
  {
    chips,
    rival,
    handsLeft,
  }: {
    chips: number;
    rival?: { chips: number; bet: number };
    handsLeft: number;
  },
  roll: number,
) {
  const { minBet, maxBet, chaseRate } = mediumProfiles[personality];
  const baseBet = minBet + Math.floor(roll * (maxBet - minBet + 1));
  if (!rival) return baseBet;

  const gap = rival.chips - chips;
  if (gap > 0) {
    // A regular win puts us ahead if the leader's chips stay put.
    const bet =
      handsLeft === 1
        ? gap + 1
        : baseBet + Math.round((gap * chaseRate) / Math.sqrt(handsLeft));
    return Math.min(blackjackMaxBet, bet);
  }

  if (gap === 0 || personality !== "cautious") return baseBet;

  // Leave room for a loss against a rival winning a matching or larger bet.
  const lead = -gap;
  const protectedBet = Math.min(
    Math.floor((lead - 1) / 2),
    lead - rival.bet - 1,
  );
  return Math.max(
    blackjackMinBet,
    Math.min(protectedBet, maxBet, Math.max(baseBet, rival.bet)),
  );
}

function shouldSplit(rank: BlackjackCard["rank"], dealer: number) {
  switch (rank) {
    case "A":
    case "8":
      return true;
    case "2":
    case "3":
    case "7":
      return dealer <= 7;
    case "4":
      return dealer === 5 || dealer === 6;
    case "6":
      return dealer <= 6;
    case "9":
      return dealer <= 6 || dealer === 8 || dealer === 9;
    default:
      return false;
  }
}

// Multi-deck basic strategy with the dealer standing on soft 17 and
// doubling allowed after a split.
function basicPlay(
  total: number,
  soft: boolean,
  dealer: number,
  canDouble: boolean,
): BlackjackAction {
  if (soft) {
    if (total >= 19) return "stand";
    const stand = total === 18 && dealer <= 8;
    const double =
      dealer <= 6 &&
      ((total >= 17 && dealer >= 3) ||
        (total >= 15 && dealer >= 4) ||
        (total >= 13 && dealer >= 5));
    if (canDouble && double) return "double";
    return stand ? "stand" : "hit";
  }
  const double =
    (total === 11 && dealer <= 10) ||
    (total === 10 && dealer <= 9) ||
    (total === 9 && dealer >= 3 && dealer <= 6);
  if (canDouble && double) return "double";
  if (
    total >= 17 ||
    (total >= 12 && dealer <= 6 && (total > 12 || dealer >= 4))
  )
    return "stand";
  return "hit";
}

export function cpuAction(
  personality: CpuPersonality,
  cards: readonly BlackjackCard[],
  upcard: BlackjackCard,
  actions: readonly BlackjackAction[],
  roll: number,
): BlackjackAction {
  const dealer = blackjackTotal([upcard]).total;
  const pair = cards[0];
  if (pair && actions.includes("split") && shouldSplit(pair.rank, dealer))
    return "split";

  const { total, soft } = blackjackTotal(cards);
  const canDouble = actions.includes("double");
  const play = basicPlay(total, soft, dealer, canDouble);
  if (roll >= mediumProfiles[personality].mistakeChance) return play;

  switch (personality) {
    case "cautious":
      if (play === "double") return basicPlay(total, soft, dealer, false);
      if (!soft && total >= 15 && play === "hit") return "stand";
      break;
    case "balanced":
      if (!soft && total === 16 && play === "hit") return "stand";
      break;
    case "bold":
      if (!soft && total <= 13 && play === "stand") return "hit";
      if (!soft && total === 10 && dealer === 10 && canDouble) return "double";
      break;
  }
  return play;
}
