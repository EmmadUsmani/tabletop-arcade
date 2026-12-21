import {
  type BlackjackAction,
  type BlackjackCard,
  type BlackjackDebugScenario,
  BlackjackGame,
  BlackjackShoe,
  type BlackjackState,
  type BlackjackView,
  blackjackBetStep,
  blackjackTotal,
  blackjackTurnMs,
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

type BlackjackMove = { playerId: string; command: BlackjackCommand };
type TimedBlackjackMove = BlackjackMove & {
  kind: "cpu" | "timeout";
  delay: number;
};
const blackjackCpuDelayMs = 500;
const blackjackAutoplayRoundDelayMs = 1_500;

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
    // A split produces 11 and 10. Double the first hand and hit the second
    // to see a win and a loss against the dealer's drawn 20.
    ...(split
      ? ([
          { rank: "3", suit: "clubs" },
          { rank: "2", suit: "hearts" },
          { rank: "K", suit: "diamonds" },
          { rank: "9", suit: "clubs" },
          { rank: "4", suit: "diamonds" },
        ] satisfies BlackjackCard[])
      : []),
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
  private revision = 0;
  private change: BlackjackView["change"] = null;
  private turnId = 1;
  private turnClock: { turnId: number; endsAt: number } | null = null;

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
    if (this.game.addPlayer(id)) this.recordChange();
    else this.pendingPlayers.add(id);
  }

  private recordChange(change: BlackjackView["change"] = null) {
    this.revision += 1;
    this.change = change;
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
    this.recordChange({ type: "reset" });
  }

  get view(): BlackjackView {
    const { phase, round, dealer, players, turn, standings } =
      this.game.snapshot;
    const active = turn && players[turn.seatIndex];
    return {
      revision: this.revision,
      change: this.change,
      phase,
      round,
      dealer: dealer.map((card, index) =>
        phase === "playing" && index === 1 ? null : card,
      ),
      players: players.map(({ id, chips, hands }) => ({
        id,
        nickname: this.nicknames.get(id) ?? "",
        chips,
        hands: hands.map(({ cards, bet, doubled, outcome }) => ({
          cards,
          bet,
          doubled,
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
              remainingMs: this.remainingMs,
            }
          : null,
      standings,
    };
  }

  private get remainingMs() {
    if (this.turnClock?.turnId !== this.turnId) return null;
    return Math.max(0, Math.ceil(this.turnClock.endsAt - performance.now()));
  }

  get turnExpired() {
    return this.remainingMs === 0;
  }

  nextTimedMove(autoplay: boolean): TimedBlackjackMove | undefined {
    const state = this.game.snapshot;
    const cpu = this.nextCpuMove(state, autoplay);
    if (cpu) {
      this.turnClock = null;
      return {
        ...cpu,
        kind: "cpu",
        delay:
          cpu.command.type === "blackjack_next_round"
            ? blackjackAutoplayRoundDelayMs
            : blackjackCpuDelayMs,
      };
    }

    const { players, turn } = state;
    const active = turn && players[turn.seatIndex];
    if (!active || autoplay || this.cpuIds.has(active.id)) {
      this.turnClock = null;
      return;
    }
    if (this.turnClock?.turnId !== this.turnId) {
      this.turnClock = {
        turnId: this.turnId,
        endsAt: performance.now() + blackjackTurnMs,
      };
    }
    return {
      kind: "timeout",
      playerId: active.id,
      command: { type: "blackjack_act", turnId: this.turnId, action: "stand" },
      delay: this.remainingMs ?? blackjackTurnMs,
    };
  }

  private nextCpuMove(
    { phase, round, players, dealer, turn }: BlackjackState,
    autoplay: boolean,
  ): BlackjackMove | undefined {
    if (!autoplay && this.cpuIds.size === 0) return;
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
    const { round, turn } = this.game.snapshot;
    switch (request.type) {
      case "blackjack_bet":
        if (
          request.round !== round ||
          !this.game.placeBet(playerId, request.bet)
        )
          return false;
        this.recordChange();
        return true;
      case "blackjack_act":
        if (
          !turn ||
          request.turnId !== this.turnId ||
          !this.game.act(playerId, request.action)
        ) {
          return false;
        }
        this.turnId += 1;
        this.recordChange({
          type: "action",
          playerId,
          handIndex: turn.handIndex,
          action: request.action,
        });
        return true;
      case "blackjack_next_round":
        if (request.round !== round || !this.game.nextRound()) return false;
        for (const id of this.pendingPlayers) this.game.addPlayer(id);
        this.pendingPlayers.clear();
        this.turnId += 1;
        this.recordChange();
        return true;
    }
  }

  withdraw(playerId: string) {
    if (this.pendingPlayers.delete(playerId)) {
      this.nicknames.delete(playerId);
      return;
    }
    const { players, turn } = this.game.snapshot;
    if (!this.game.withdraw(playerId)) return;
    this.nicknames.delete(playerId);
    this.recordChange();
    if (turn && players[turn.seatIndex]?.id === playerId) this.turnId += 1;
  }
}
