import {
  blackjackPayoutMultipliers,
  blackjackStartingChips,
  blackjackTotal,
} from "./blackjack";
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
  bet: 210,
  shuffle: 420,
  deal: 765,
  blackjack: 340,
  hit: 240,
  stand: 260,
  double: 320,
  split: 300,
  "split-deal": 200,
  bust: 280,
  reveal: 240,
  "dealer-hit": 220,
  payout: 230,
  push: 210,
  collect: 210,
  discard: 620,
};

export const blackjackMotionRate = (fast: boolean) => (fast ? 5 : 1);
export const openingCardFlightMs = 240;
export const openingCardStaggerMs = 35;

export type TableStep = {
  kind: keyof typeof duration;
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
    const after = structuredClone(draft);
    const stepDuration =
      kind === "deal"
        ? openingCardFlightMs +
          (draft.players.length * 2 + 1) * openingCardStaggerMs
        : duration[kind];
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
      const payout = hand.bet * blackjackPayoutMultipliers[outcome];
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
