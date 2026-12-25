import {
  blackjackPayout,
  blackjackStartingChips,
  blackjackTotal,
} from "./blackjack";
import { blackjackShoeSize } from "./blackjack-cards";
import type { BlackjackOutcome, BlackjackView } from "./blackjack-view";

export type HandLocation = { playerId: string; handIndex: number };
type Cue = { hand: HandLocation | "dealer"; label: string };
type ChipLocation = "stack" | "wager" | "tray";

export type ChipTransfer = {
  hand: HandLocation;
  amount: number;
  from: ChipLocation;
  to: ChipLocation;
};

const duration = {
  bet: 380,
  shuffle: 900,
  blackjack: 620,
  hit: 460,
  stand: 320,
  double: 560,
  split: 460,
  "split-deal": 380,
  bust: 480,
  reveal: 620,
  "dealer-hit": 460,
  payout: 480,
  push: 400,
  collect: 420,
  discard: 760,
};

export const blackjackMotionRate = (fast: boolean) => (fast ? 5 : 1);
export const openingCardFlightMs = 420;
export const openingCardStaggerMs = 130;
export const chipStaggerMs = 28;

const chipValues = [5000, 1000, 500, 100, 25, 5, 1] as const;
export type ChipValue = (typeof chipValues)[number];

export function chipPieces(amount: number): ChipValue[] {
  const chips: ChipValue[] = [];
  for (const value of chipValues) {
    const count = Math.floor(amount / value);
    for (let index = 0; index < count; index++) chips.push(value);
    amount %= value;
  }
  return chips;
}

export function wagerPieces(bet: number, doubled: boolean): ChipValue[] {
  if (!doubled) return chipPieces(bet);
  const stake = chipPieces(bet / 2);
  return [...stake, ...stake];
}

export function transferPieces(move: ChipTransfer, before: BlackjackView) {
  if (move.from !== "wager") return chipPieces(move.amount);
  const hand = before.players.find(({ id }) => id === move.hand.playerId)
    ?.hands[move.hand.handIndex];
  // Clear the top chip first, including both halves of a doubled wager.
  return wagerPieces(move.amount, !!hand?.doubled).reverse();
}

export type TableStep = {
  kind: keyof typeof duration | "deal";
  duration: number;
  before: BlackjackView;
  after: BlackjackView;
  cues: Cue[];
  transfers: ChipTransfer[];
};

const resultLabels: Record<BlackjackOutcome, string> = {
  blackjack: "Blackjack",
  win: "Win",
  push: "Push",
  loss: "Loss",
};

function clearCards(view: BlackjackView): BlackjackView {
  return {
    ...view,
    dealer: [],
    players: view.players.map((player) => ({
      ...player,
      hands: player.hands.map((hand) => ({ ...hand, cards: [] })),
    })),
  };
}

function newlyDrawnCards(before: BlackjackView, after: BlackjackView) {
  const count = (player: BlackjackView["players"][number] | undefined) =>
    player?.hands.reduce((sum, hand) => sum + hand.cards.length, 0) ?? 0;
  return after.players.reduce(
    (sum, player) =>
      sum +
      Math.max(
        0,
        count(player) -
          count(before.players.find(({ id }) => id === player.id)),
      ),
    Math.max(0, after.dealer.length - before.dealer.length),
  );
}

export function tableOnArrival(view: BlackjackView) {
  return view.phase === "finished" ? clearCards(view) : view;
}

// The HUD uses the latest server view. These intermediate views belong only to
// the scene, so a new command can't skip a card or reveal it early on the felt.
export function tableSteps(previous: BlackjackView, next: BlackjackView) {
  const steps: TableStep[] = [];
  const { change } = next;
  if (change?.type === "reset") {
    previous = {
      ...next,
      phase: "betting",
      shoeShuffles: 0,
      shoeCards: blackjackShoeSize,
      discardedCards: 0,
      turn: null,
      standings: [],
      dealer: [],
      players: next.players.map((player) => ({
        ...player,
        chips: blackjackStartingChips,
        hands: [],
      })),
    };
  } else if (previous.round !== next.round) {
    return steps;
  }

  const draft = structuredClone(previous);
  draft.change = change;
  draft.revision = next.revision;
  draft.fastMotion = next.fastMotion;
  draft.shoeShuffles = next.shoeShuffles;
  let before = previous;
  function add(
    kind: TableStep["kind"],
    cues: Cue[] = [],
    transfers: ChipTransfer[] = [],
  ) {
    draft.shoeCards -= newlyDrawnCards(before, draft);
    const after = structuredClone(draft);
    const chipCount = transfers.reduce(
      (count, move) => count + transferPieces(move, before).length,
      0,
    );
    const stepDuration =
      kind === "deal"
        ? openingCardFlightMs +
          (draft.players.length * 2 + 1) * openingCardStaggerMs
        : duration[kind] + Math.max(0, chipCount - 1) * chipStaggerMs;
    steps.push({
      kind,
      duration: stepDuration,
      before,
      after,
      cues,
      transfers,
    });
    before = after;
  }

  // Seats can join during betting and can leave during a hand.
  draft.players = next.players.map(
    (player) =>
      draft.players.find(({ id }) => player.id === id) ?? {
        ...player,
        hands: [],
      },
  );
  if (previous.phase === "betting") {
    for (const player of draft.players) {
      const hand = next.players.find(({ id }) => player.id === id)?.hands[0];
      if (player.hands.length || !hand) continue;
      player.chips -= hand.bet;
      player.hands.push({ ...hand, cards: [], outcome: null });
      add(
        "bet",
        [],
        [
          {
            hand: { playerId: player.id, handIndex: 0 },
            amount: hand.bet,
            from: "stack",
            to: "wager",
          },
        ],
      );
    }
  }
  if (next.shoeShuffles > previous.shoeShuffles) {
    draft.shoeCards = next.shoeCards + newlyDrawnCards(previous, next);
    draft.discardedCards = next.discardedCards;
    add("shuffle", [{ hand: "dealer", label: "Shuffling" }]);
  }
  if (previous.phase === "betting") {
    if (!next.dealer.length) return steps;
    draft.phase = "playing";
    draft.bettingPlayerId = null;
    draft.dealer = [next.dealer[0] ?? null, null];
    const naturals: Cue[] = [];
    for (const player of draft.players) {
      const hand = player.hands[0];
      const final = next.players.find(({ id }) => id === player.id)?.hands[0];
      if (!hand || !final) continue;
      hand.cards = final.cards.slice(0, 2);
      if (blackjackTotal(hand.cards).total === 21) {
        naturals.push({
          hand: { playerId: player.id, handIndex: 0 },
          label: "Blackjack",
        });
      }
    }
    add("deal");
    if (naturals.length) add("blackjack", naturals);
  }

  if (change?.type === "action") {
    const { action, handIndex, playerId } = change;
    const location = { playerId, handIndex };
    const player = draft.players.find(({ id }) => id === playerId);
    const final = next.players.find(({ id }) => id === playerId);
    const hand = player?.hands[handIndex];
    const finalHand = final?.hands[handIndex];
    if (player && hand && finalHand) {
      if (action === "split") {
        const [left, right] = hand.cards;
        if (left && right) {
          player.chips -= hand.bet;
          player.hands.splice(
            handIndex,
            1,
            { ...hand, cards: [left] },
            { ...hand, cards: [right] },
          );
          add(
            "split",
            [{ hand: location, label: "Split" }],
            [
              {
                hand: { playerId, handIndex: handIndex + 1 },
                amount: hand.bet,
                from: "stack",
                to: "wager",
              },
            ],
          );
          for (const index of [handIndex, handIndex + 1]) {
            const splitHand = player.hands[index];
            const updated = final?.hands[index];
            if (!splitHand || !updated) continue;
            splitHand.cards = updated.cards;
            add("split-deal");
          }
        }
      } else {
        const transfers: ChipTransfer[] = [];
        if (action === "double") {
          player.chips -= hand.bet;
          transfers.push({
            hand: location,
            amount: hand.bet,
            from: "stack",
            to: "wager",
          });
          hand.bet = finalHand.bet;
          hand.doubled = true;
        }
        hand.cards = finalHand.cards;
        const labels = { hit: "Hit", stand: "Stand", double: "Double" };
        add(action, [{ hand: location, label: labels[action] }], transfers);
        if (blackjackTotal(hand.cards).total > 21)
          add("bust", [{ hand: location, label: "Bust" }]);
      }
    }
  }

  if (next.phase === "clearing" && previous.phase === "results") {
    draft.phase = "clearing";
    draft.discardedCards = next.discardedCards;
    add("discard");
    return steps;
  }

  if (next.phase !== "dealer" && next.phase !== "results") return steps;
  draft.turn = null;
  const hole = next.dealer[1];
  if (draft.dealer[1] === null && hole) {
    draft.dealer[1] = hole;
    add("reveal");
    if (
      blackjackTotal(next.dealer.slice(0, 2).filter((card) => card !== null))
        .total === 21
    )
      add("blackjack", [{ hand: "dealer", label: "Blackjack" }]);
  }
  for (const card of next.dealer.slice(draft.dealer.length)) {
    draft.dealer.push(card);
    add("dealer-hit", [{ hand: "dealer", label: "Hit" }]);
  }
  if (
    next.dealer.length > previous.dealer.length &&
    blackjackTotal(next.dealer.filter((card) => card !== null)).total > 21
  ) {
    add("bust", [{ hand: "dealer", label: "Bust" }]);
  }
  if (next.phase !== "results") return steps;

  draft.phase = "results";
  for (const player of draft.players) {
    const final = next.players.find(({ id }) => id === player.id);
    for (const [handIndex, hand] of player.hands.entries()) {
      const outcome = final?.hands[handIndex]?.outcome;
      if (!outcome || hand.outcome) continue;
      hand.outcome = outcome;
      const location = { playerId: player.id, handIndex };
      const payout = blackjackPayout(hand.bet, outcome);
      player.chips += payout;
      if (outcome === "loss") {
        add(
          "collect",
          [{ hand: location, label: "Loss" }],
          [{ hand: location, amount: hand.bet, from: "wager", to: "tray" }],
        );
      } else {
        const transfers: ChipTransfer[] = [
          { hand: location, amount: hand.bet, from: "wager", to: "stack" },
        ];
        if (payout > hand.bet) {
          transfers.push({
            hand: location,
            amount: payout - hand.bet,
            from: "tray",
            to: "stack",
          });
        }
        add(
          outcome === "push" ? "push" : "payout",
          [{ hand: location, label: resultLabels[outcome] }],
          transfers,
        );
      }
    }
  }

  return steps;
}
