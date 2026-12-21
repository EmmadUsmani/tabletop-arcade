import {
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackDebugScenario,
  BlackjackGame,
  BlackjackShoe,
  type BlackjackView,
  blackjackBetStep,
  blackjackTotal,
  type ClientMessage,
  type RoomPlayer,
  type RoomSettings,
} from "@tabletop-arcade/shared";

export type BlackjackRequest = Extract<
  ClientMessage,
  { type: "blackjack_bet" | "blackjack_act" | "blackjack_next_round" }
>;

type BlackjackCommand = {
  [Type in BlackjackRequest["type"]]: Omit<
    Extract<BlackjackRequest, { type: Type }>,
    "requestId"
  >;
}[BlackjackRequest["type"]];

function debugOpeningCards(
  scenario: Exclude<BlackjackDebugScenario, "final_hand">,
  playerIds: readonly string[],
  hostId: string,
): BlackjackCard[] {
  // Blackjack deals one card per seat and then to the dealer on each pass.
  const split = scenario === "split_hand";
  const firstPass = playerIds.map(
    (id): BlackjackCard =>
      id === hostId
        ? { rank: split ? "8" : "9", suit: "hearts" }
        : { rank: "10", suit: "clubs" },
  );
  const secondPass = playerIds.map(
    (id): BlackjackCard =>
      id === hostId
        ? { rank: "8", suit: "diamonds" }
        : { rank: "7", suit: "clubs" },
  );
  return [
    ...firstPass,
    { rank: split ? "6" : "A", suit: "spades" },
    ...secondPass,
    { rank: split ? "10" : "K", suit: "spades" },
  ];
}

function cpuAction(
  cards: BlackjackCard[],
  upcard: BlackjackCard,
  actions: BlackjackAction[],
): BlackjackAction {
  const { total, soft } = blackjackTotal(cards);
  const dealer = blackjackTotal([upcard]).total;
  if (soft) {
    return total >= 19 || (total === 18 && dealer <= 8) ? "stand" : "hit";
  }
  if (
    actions.includes("double") &&
    (total === 10 || total === 11) &&
    total > dealer
  ) {
    return "double";
  }
  if (
    total >= 17 ||
    (total >= 12 && dealer <= 6 && (total > 12 || dealer >= 4))
  ) {
    return "stand";
  }
  return "hit";
}

export class RoomBlackjack {
  private game: BlackjackGame;
  private nicknames: Map<string, string>;
  private readonly cpuIds: Set<string>;
  private readonly pendingPlayers = new Set<string>();
  private turnId = 1;

  constructor(players: RoomPlayer[], hands: RoomSettings["hands"]) {
    this.game = new BlackjackGame(
      players.map(({ id }) => id),
      hands,
    );
    this.nicknames = new Map(players.map(({ id, nickname }) => [id, nickname]));
    this.cpuIds = new Set(
      players.filter(({ kind }) => kind === "cpu").map(({ id }) => id),
    );
  }

  join({ id, nickname }: Extract<RoomPlayer, { kind: "human" }>) {
    this.nicknames.set(id, nickname);
    if (!this.game.addPlayer(id)) this.pendingPlayers.add(id);
  }

  loadDebugScenario(
    scenario: BlackjackDebugScenario,
    players: RoomPlayer[],
    hostId: string,
    hands: RoomSettings["hands"],
  ) {
    const ids = players.map(({ id }) => id);
    if (scenario === "final_hand") {
      this.game = new BlackjackGame(ids, hands, undefined, hands);
    } else {
      const shoe = new BlackjackShoe(
        Math.random,
        debugOpeningCards(scenario, ids, hostId),
      );
      this.game = new BlackjackGame(ids, hands, shoe);
      for (const id of ids) this.game.placeBet(id, 10);
    }
    this.nicknames = new Map(players.map(({ id, nickname }) => [id, nickname]));
    this.pendingPlayers.clear();
    this.turnId += 1;
  }

  get view(): BlackjackView {
    const { phase, round, dealer, players, turn, standings } =
      this.game.snapshot;
    const active = turn && players[turn.seatIndex];
    return {
      phase,
      round,
      dealer: dealer.map((card, index) =>
        phase === "playing" && index === 1 ? null : card,
      ),
      players: players.map(({ id, chips, hands }) => ({
        id,
        nickname: this.nicknames.get(id) ?? "",
        chips,
        hands: hands.map(({ cards, bet, outcome }) => ({
          cards,
          bet,
          outcome,
        })),
      })),
      turn:
        turn && active
          ? {
              playerId: active.id,
              handIndex: turn.handIndex,
              actions: this.game.availableActions,
              id: this.turnId,
            }
          : null,
      standings,
    };
  }

  nextCpuMove(
    autoplay: boolean,
  ): { playerId: string; command: BlackjackCommand } | undefined {
    if (!autoplay && this.cpuIds.size === 0) return;
    const { phase, round, players, dealer, turn } = this.game.snapshot;
    if (autoplay && phase === "round_over" && players[0]) {
      return {
        playerId: players[0].id,
        command: { type: "blackjack_next_round", round },
      };
    }
    if (phase === "betting") {
      const cpu = players.find(
        ({ id, hands }) =>
          (autoplay || this.cpuIds.has(id)) && hands.length === 0,
      );
      if (!cpu) return;

      // Wager 6–14 chips in the same increments offered to human players.
      const bet = blackjackBetStep * (3 + Math.floor(Math.random() * 5));
      return {
        playerId: cpu.id,
        command: { type: "blackjack_bet", round, bet },
      };
    }
    if (!turn) return;

    const active = players[turn.seatIndex];
    const hand = active?.hands[turn.handIndex];
    const upcard = dealer[0];
    if (
      !active ||
      !hand ||
      !upcard ||
      (!autoplay && !this.cpuIds.has(active.id))
    ) {
      return;
    }

    return {
      playerId: active.id,
      command: {
        type: "blackjack_act",
        turnId: this.turnId,
        action: cpuAction(hand.cards, upcard, this.game.availableActions),
      },
    };
  }

  apply(playerId: string, request: BlackjackCommand) {
    const { round } = this.game.snapshot;
    switch (request.type) {
      case "blackjack_bet":
        return (
          request.round === round && this.game.placeBet(playerId, request.bet)
        );
      case "blackjack_act":
        if (
          request.turnId !== this.turnId ||
          !this.game.act(playerId, request.action)
        ) {
          return false;
        }
        this.turnId += 1;
        return true;
      case "blackjack_next_round":
        if (request.round !== round || !this.game.nextRound()) return false;
        for (const id of this.pendingPlayers) this.game.addPlayer(id);
        this.pendingPlayers.clear();
        this.turnId += 1;
        return true;
    }
  }

  withdraw(playerId: string) {
    if (this.pendingPlayers.delete(playerId)) {
      this.nicknames.delete(playerId);
    } else if (this.game.withdraw(playerId)) {
      this.nicknames.delete(playerId);
      this.turnId += 1;
    }
  }
}
