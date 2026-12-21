import {
  type BlackjackCard,
  BlackjackShoe,
  blackjackShoeSize,
  blackjackTotal,
  cardValue,
} from "./blackjack-cards";
import {
  blackjackBetStep,
  blackjackHandCounts,
  blackjackMaxBet,
  blackjackMaxHandsPerPlayer,
  blackjackMinBet,
  blackjackSeatCount,
  blackjackStartingChips,
  blackjackTurnMs,
} from "./blackjack-rules";
import type { BlackjackAction, BlackjackOutcome } from "./blackjack-view";

export {
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackOutcome,
  BlackjackShoe,
  blackjackBetStep,
  blackjackMaxBet,
  blackjackMinBet,
  blackjackStartingChips,
  blackjackTotal,
  blackjackTurnMs,
};

interface BlackjackHand {
  cards: BlackjackCard[];
  bet: number;
  doubled: boolean;
  stood: boolean;
  outcome: BlackjackOutcome | null;
}

interface BlackjackPlayer {
  id: string;
  chips: number;
  hands: BlackjackHand[];
}

interface BlackjackTurn {
  seatIndex: number;
  handIndex: number;
}

interface BlackjackStanding {
  playerId: string;
  chips: number;
  place: number;
}

export function rankBlackjackPlayers<T extends { chips: number }>(
  players: readonly T[],
) {
  const ordered = [...players].sort((a, b) => b.chips - a.chips);
  let place = 1;
  return ordered.map((player, index) => {
    if (ordered[index - 1]?.chips !== player.chips) place = index + 1;
    return { player, place };
  });
}

export interface BlackjackState {
  phase: "betting" | "playing" | "round_over" | "finished";
  round: number;
  handCount: (typeof blackjackHandCounts)[number];
  players: BlackjackPlayer[];
  dealer: BlackjackCard[];
  turn: BlackjackTurn | null;
  standings: BlackjackStanding[];
}

const blackjackPayoutMultipliers: Record<BlackjackOutcome, number> = {
  blackjack: 2.5,
  win: 2,
  push: 1,
  loss: 0,
};

// Includes the original stake when the outcome returns it.
export function blackjackPayout(bet: number, outcome: BlackjackOutcome) {
  return Math.ceil(bet * blackjackPayoutMultipliers[outcome]);
}

function at<T>(items: T[], index: number): T {
  const item = items[index];
  if (item === undefined) throw new Error("Invalid blackjack state index");
  return item;
}

function createHand(bet: number, cards: BlackjackCard[] = []): BlackjackHand {
  return { bet, cards, doubled: false, stood: false, outcome: null };
}

function createPlayer(id: string): BlackjackPlayer {
  return { id, chips: blackjackStartingChips, hands: [] };
}

function isNatural(cards: BlackjackCard[]) {
  return cards.length === 2 && blackjackTotal(cards).total === 21;
}

function handOutcome(
  playerTotal: number,
  playerNatural: boolean,
  dealerTotal: number,
  dealerNatural: boolean,
): BlackjackOutcome {
  if (playerTotal > 21) return "loss";
  if (dealerNatural) return playerNatural ? "push" : "loss";
  if (playerNatural) return "blackjack";
  if (dealerTotal > 21 || playerTotal > dealerTotal) return "win";
  return playerTotal === dealerTotal ? "push" : "loss";
}

export class BlackjackGame {
  private readonly state: BlackjackState;
  private hasDealt = false;

  constructor(
    playerIds: readonly string[],
    handCount: BlackjackState["handCount"],
    private readonly shoe: Pick<BlackjackShoe, "startRound" | "draw"> &
      Partial<
        Pick<BlackjackShoe, "shuffleCount" | "remainingCount" | "discardCount">
      > = new BlackjackShoe(),
    firstRound = 1,
  ) {
    if (
      playerIds.length < 1 ||
      playerIds.length > blackjackSeatCount ||
      new Set(playerIds).size !== playerIds.length
    ) {
      throw new Error("Blackjack requires one to seven distinct players");
    }
    if (!blackjackHandCounts.includes(handCount)) {
      throw new Error("Unsupported blackjack hand count");
    }
    if (
      !Number.isInteger(firstRound) ||
      firstRound < 1 ||
      firstRound > handCount
    ) {
      throw new Error("Invalid starting blackjack round");
    }
    this.state = {
      phase: "betting",
      round: firstRound,
      handCount,
      players: playerIds.map(createPlayer),
      dealer: [],
      turn: null,
      standings: [],
    };
  }

  // Authoritative state includes the dealer's hole card.
  get snapshot(): BlackjackState {
    return structuredClone(this.state);
  }

  get shoeShuffles() {
    return this.hasDealt ? (this.shoe.shuffleCount ?? 0) : 0;
  }

  get shoeCards() {
    return this.shoe.remainingCount ?? blackjackShoeSize;
  }

  discardCount(includeCurrentHand: boolean) {
    return this.shoe.discardCount?.(includeCurrentHand) ?? 0;
  }

  get availableActions(): BlackjackAction[] {
    const { turn, players } = this.state;
    if (!turn) return [];
    const player = at(players, turn.seatIndex);
    const { cards } = at(player.hands, turn.handIndex);
    const actions: BlackjackAction[] = ["hit", "stand"];
    if (cards.length === 2) {
      actions.push("double");
      if (
        player.hands.length < blackjackMaxHandsPerPlayer &&
        cardValue(at(cards, 0)) === cardValue(at(cards, 1))
      ) {
        actions.push("split");
      }
    }
    return actions;
  }

  addPlayer(playerId: string): boolean {
    const { phase, players } = this.state;
    if (
      phase !== "betting" ||
      players.length >= blackjackSeatCount ||
      players.some(({ id }) => id === playerId)
    ) {
      return false;
    }
    players.push(createPlayer(playerId));
    return true;
  }

  placeBet(playerId: string, bet: number): boolean {
    if (
      this.state.phase !== "betting" ||
      !Number.isInteger(bet) ||
      bet < blackjackMinBet ||
      bet > blackjackMaxBet
    ) {
      return false;
    }
    const player = this.state.players.find((seat) => seat.id === playerId);
    if (!player || player.hands.length > 0) return false;

    player.chips -= bet;
    player.hands.push(createHand(bet));
    if (this.state.players.every((seat) => seat.hands.length > 0)) this.deal();
    return true;
  }

  act(playerId: string, action: BlackjackAction): boolean {
    const { turn } = this.state;
    if (!turn) return false;
    const { seatIndex, handIndex } = turn;
    const player = at(this.state.players, seatIndex);
    if (player.id !== playerId || !this.availableActions.includes(action)) {
      return false;
    }

    const hand = at(player.hands, handIndex);
    switch (action) {
      case "hit":
        hand.cards.push(this.shoe.draw());
        break;
      case "stand":
        hand.stood = true;
        break;
      case "double":
        player.chips -= hand.bet;
        hand.bet *= 2;
        hand.doubled = true;
        hand.cards.push(this.shoe.draw());
        hand.stood = true;
        break;
      case "split":
        player.chips -= hand.bet;
        player.hands.splice(
          handIndex,
          1,
          createHand(hand.bet, [at(hand.cards, 0), this.shoe.draw()]),
          createHand(hand.bet, [at(hand.cards, 1), this.shoe.draw()]),
        );
        break;
    }
    this.advanceTurn(seatIndex, handIndex);
    return true;
  }

  nextRound(): boolean {
    if (this.state.phase !== "round_over") return false;
    this.state.round += 1;
    this.state.phase = "betting";
    this.state.dealer = [];
    for (const player of this.state.players) player.hands = [];
    return true;
  }

  withdraw(playerId: string) {
    const { players, phase, turn } = this.state;
    if (phase === "finished" || players.length <= 1) return false;
    const index = players.findIndex(({ id }) => id === playerId);
    if (index === -1) return false;
    players.splice(index, 1);

    if (phase === "betting" && players.every((seat) => seat.hands.length > 0)) {
      this.deal();
    } else if (turn && turn.seatIndex === index) {
      this.advanceTurn(index, 0);
    } else if (turn && turn.seatIndex > index) {
      turn.seatIndex -= 1;
    }
    return true;
  }

  private deal() {
    const { players, dealer } = this.state;
    this.shoe.startRound();
    this.hasDealt = true;
    for (let pass = 0; pass < 2; pass += 1) {
      for (const player of players)
        at(player.hands, 0).cards.push(this.shoe.draw());
      dealer.push(this.shoe.draw());
    }
    this.state.phase = "playing";
    if (isNatural(dealer)) this.settle();
    else this.advanceTurn(0, 0);
  }

  private advanceTurn(firstSeat: number, firstHand: number) {
    const { players } = this.state;
    for (
      let seatIndex = firstSeat;
      seatIndex < players.length;
      seatIndex += 1
    ) {
      const { hands } = at(players, seatIndex);
      const start = seatIndex === firstSeat ? firstHand : 0;
      for (let handIndex = start; handIndex < hands.length; handIndex += 1) {
        const hand = at(hands, handIndex);
        if (!hand.stood && blackjackTotal(hand.cards).total < 21) {
          this.state.turn = { seatIndex, handIndex };
          return;
        }
      }
    }
    this.settle();
  }

  private settle() {
    const { dealer, players } = this.state;
    const dealerNatural = isNatural(dealer);
    const hasLiveHand = players.some((player) =>
      player.hands.some(
        ({ cards }) =>
          blackjackTotal(cards).total <= 21 &&
          !(player.hands.length === 1 && isNatural(cards)),
      ),
    );
    if (!dealerNatural && hasLiveHand) {
      while (blackjackTotal(dealer).total < 17) dealer.push(this.shoe.draw());
    }
    const dealerTotal = blackjackTotal(dealer).total;
    for (const player of players) {
      for (const hand of player.hands) {
        hand.outcome = handOutcome(
          blackjackTotal(hand.cards).total,
          player.hands.length === 1 && isNatural(hand.cards),
          dealerTotal,
          dealerNatural,
        );
        player.chips += blackjackPayout(hand.bet, hand.outcome);
      }
    }

    this.state.turn = null;
    this.state.phase = "round_over";
    if (this.state.round === this.state.handCount) {
      this.state.phase = "finished";
      this.state.standings = rankBlackjackPlayers(players).map(
        ({ player, place }) => ({
          playerId: player.id,
          chips: player.chips,
          place,
        }),
      );
    }
  }
}
