import {
  type BlackjackCard,
  type BlackjackDebugScenario,
  BlackjackGame,
  BlackjackShoe,
  type BlackjackState,
  type BlackjackView,
  blackjackMotionRate,
  blackjackPayout,
  blackjackTurnMs,
  type ClientMessage,
  type CpuPersonality,
  type DebugAutoplaySpeed,
  type RoomPlayer,
  type RoomSettings,
  tableSteps,
} from "@tabletop-arcade/shared";
import { cpuAction, cpuBet } from "./blackjack-cpu";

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

type TimedBlackjackMove = { delay: number; run: () => boolean };
type Settlement = "dealer" | "results" | "clearing";

const resultsHoldMs = 2_000;
const seatBeatMs = 220;
const dealBeatMs = 270;
const cueBeatMs = 300;
const revealBeatMs = 450;
const dealerDrawBeatMs = 260;
const payoutBeatMs = 400;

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

export class RoomBlackjack {
  private game: BlackjackGame;
  private nicknames: Map<string, string>;
  private readonly cpuPersonalities: Map<string, CpuPersonality>;
  private readonly pendingPlayers = new Set<string>();
  private revision = 0;
  private change: BlackjackView["change"] = null;
  private turnId = 1;
  private humanTurn: { turnId: number; endsAt: number | null } | null = null;
  private readyAt = 0;
  private settlement: Settlement | null = null;
  private dealerVisible = 1;
  private autoplay = false;
  private autoplaySpeed: DebugAutoplaySpeed = "normal";
  private cpuPlan: {
    playerId: string;
    round: number;
    turnId: number | null;
    startedAt: number;
    thinkingMs: number;
  } | null = null;

  constructor(
    players: RoomPlayer[],
    hands: RoomSettings["hands"],
    private readonly options: {
      fastMotion?: boolean;
      autoStand?: boolean;
    } = {},
  ) {
    this.game = new BlackjackGame(
      players.map(({ id }) => id),
      hands,
    );
    this.nicknames = new Map(players.map(({ id, nickname }) => [id, nickname]));
    this.cpuPersonalities = new Map(
      players
        .filter((player) => player.kind === "cpu")
        .map(({ id, personality }) => [id, personality]),
    );
  }

  join({ id, nickname }: Extract<RoomPlayer, { kind: "human" }>) {
    const previous = this.view;
    this.nicknames.set(id, nickname);
    if (this.game.addPlayer(id)) this.recordChange(previous);
    else this.pendingPlayers.add(id);
  }

  private get fastMotion() {
    return (
      this.options.fastMotion === true ||
      (this.autoplay && this.autoplaySpeed === "fast")
    );
  }

  setAutoplay(enabled: boolean, speed: DebugAutoplaySpeed) {
    if (this.autoplay === enabled && this.autoplaySpeed === speed) return;
    const previous = this.view;
    if (this.autoplay !== enabled) this.humanTurn = null;
    this.autoplay = enabled;
    this.autoplaySpeed = speed;
    this.cpuPlan = null;
    this.recordChange(previous);
  }

  private recordChange(
    previous: BlackjackView,
    change: BlackjackView["change"] = null,
    beat = 0,
  ) {
    this.revision += 1;
    this.change = change;

    // Reserve time for the same queued steps the clients render.
    const next = this.view;
    const steps = tableSteps(previous, next);
    const handoff =
      previous.turn &&
      next.turn &&
      previous.turn.playerId !== next.turn.playerId;
    const animations = steps.reduce((total, step) => total + step.duration, 0);
    if (steps.some(({ kind }) => kind === "deal")) beat += dealBeatMs;
    if (steps.some(({ kind }) => kind === "bust" || kind === "blackjack"))
      beat += cueBeatMs;
    if (handoff) beat += seatBeatMs;
    if (animations || beat) {
      this.readyAt =
        Math.max(performance.now(), this.readyAt) +
        (animations + beat) / blackjackMotionRate(this.fastMotion);
    }
  }

  private beginSettlement(previous: BlackjackView["phase"]) {
    const { phase } = this.game.snapshot;
    if (
      !this.settlement &&
      previous !== "round_over" &&
      previous !== "finished" &&
      (phase === "round_over" || phase === "finished")
    ) {
      this.settlement = "dealer";
      return revealBeatMs;
    }
    return 0;
  }

  loadDebugScenario(
    scenario: BlackjackDebugScenario,
    players: RoomPlayer[],
    hostId: string,
    hands: RoomSettings["hands"],
  ) {
    const previous = this.view;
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
    this.autoplay = false;
    this.humanTurn = null;
    this.cpuPlan = null;
    this.readyAt = 0;
    this.dealerVisible = 1;
    this.settlement = null;
    this.turnId += 1;
    this.recordChange(
      previous,
      { type: "reset" },
      this.beginSettlement("betting"),
    );
  }

  get view(): BlackjackView {
    const state = this.game.snapshot;
    const { phase, round, dealer, players, turn, standings } = state;
    const active = turn && players[turn.seatIndex];
    // The rules settle the hand atomically. Reveal the dealer cards and payouts in stages.
    const showPayouts = this.settlement !== "dealer";
    const dealerCardsShown = Math.max(2, this.dealerVisible);
    const swept =
      this.settlement === "clearing" ||
      (!this.settlement && (phase === "round_over" || phase === "finished"));
    // Between rounds the shoe still holds the last hand in its in-play list.
    const priorHandPending = phase === "betting";
    return {
      revision: this.revision,
      change: this.change,
      phase: this.settlement ?? phase,
      fastMotion: this.fastMotion,
      shoeShuffles: this.game.shoeShuffles,
      shoeCards:
        this.game.shoeCards + Math.max(0, dealer.length - dealerCardsShown),
      discardedCards: this.game.discardCount(swept || priorHandPending),
      bettingPlayerId: this.nextCpuBettor(state)?.id ?? null,
      round,
      dealer: dealer
        .slice(0, dealerCardsShown)
        .map((card, index) => (index >= this.dealerVisible ? null : card)),
      players: players.map(({ id, chips, hands }) => ({
        id,
        nickname: this.nicknames.get(id) ?? "",
        chips: showPayouts
          ? chips
          : chips -
            hands.reduce(
              (payout, { bet, outcome }) =>
                payout + (outcome ? blackjackPayout(bet, outcome) : 0),
              0,
            ),
        hands: hands.map(({ cards, bet, doubled, outcome }) => ({
          cards,
          bet,
          doubled,
          outcome: showPayouts ? outcome : null,
        })),
      })),
      turn:
        turn && active
          ? {
              playerId: active.id,
              handIndex: turn.handIndex,
              actions: this.canAct ? this.game.availableActions : [],
              id: this.turnId,
              remainingMs: this.remainingMs,
            }
          : null,
      standings: this.settlement ? [] : standings,
    };
  }

  private get remainingMs() {
    const turn = this.humanTurn;
    if (turn?.turnId !== this.turnId || turn.endsAt === null) return null;
    return Math.max(0, Math.ceil(turn.endsAt - performance.now()));
  }

  private nextCpuBettor({ phase, players }: BlackjackState) {
    if (phase !== "betting") return;
    return players.find(
      ({ id, hands }) =>
        (this.autoplay || this.cpuPersonalities.has(id)) && hands.length === 0,
    );
  }

  private at(deadline: number, run: () => boolean): TimedBlackjackMove {
    return { delay: Math.max(0, Math.ceil(deadline - performance.now())), run };
  }

  nextTimedMove(): TimedBlackjackMove | undefined {
    const state = this.game.snapshot;
    const { phase, round, handCount, players, dealer, turn } = state;
    if (this.settlement)
      return this.at(this.readyAt, () => this.advanceSettlement());
    if (phase === "round_over" && this.autoplay) {
      return this.at(this.readyAt, () =>
        this.apply("", { type: "blackjack_next_round", round }),
      );
    }

    const bettor = this.nextCpuBettor(state);
    if (bettor) {
      const personality = this.cpuPersonalities.get(bettor.id) ?? "balanced";
      let rival: { chips: number; bet: number } | undefined;
      for (const { id, chips, hands } of players) {
        if (id === bettor.id) continue;
        const bet = hands[0]?.bet ?? 0;
        // A stake already on the table still counts toward the pre-hand standings.
        const startingChips = chips + bet;
        if (
          !rival ||
          startingChips > rival.chips ||
          (startingChips === rival.chips && bet > rival.bet)
        ) {
          rival = { chips: startingChips, bet };
        }
      }
      return this.cpuDecision(state, bettor.id, null, () =>
        this.apply(bettor.id, {
          type: "blackjack_bet",
          round,
          bet: cpuBet(
            personality,
            { chips: bettor.chips, rival, handsLeft: handCount - round + 1 },
            Math.random(),
          ),
        }),
      );
    }

    if (!turn) return;
    const active = players[turn.seatIndex];
    if (!active) return;
    const turnId = this.turnId;
    const personality = this.cpuPersonalities.get(active.id);
    if (this.autoplay || personality) {
      const hand = active.hands[turn.handIndex];
      const upcard = dealer[0];
      if (!hand || !upcard) return;
      return this.cpuDecision(state, active.id, turnId, () =>
        this.apply(active.id, {
          type: "blackjack_act",
          turnId,
          action: cpuAction(
            personality ?? "balanced",
            hand.cards,
            upcard,
            this.game.availableActions,
            Math.random(),
          ),
        }),
      );
    }

    if (this.humanTurn?.turnId !== turnId) {
      return this.at(this.readyAt, () => {
        const previous = this.view;
        this.humanTurn = {
          turnId,
          endsAt: this.options.autoStand
            ? performance.now() + blackjackTurnMs
            : null,
        };
        this.recordChange(previous);
        return true;
      });
    }
    const { endsAt } = this.humanTurn;
    if (endsAt === null) return;
    return this.at(
      endsAt,
      () =>
        this.remainingMs === 0 &&
        this.apply(active.id, {
          type: "blackjack_act",
          turnId,
          action: "stand",
        }),
    );
  }

  private cpuDecision(
    { round, players }: BlackjackState,
    playerId: string,
    turnId: number | null,
    run: () => boolean,
  ) {
    let plan = this.cpuPlan;
    if (
      plan?.playerId !== playerId ||
      plan.round !== round ||
      plan.turnId !== turnId
    ) {
      const index = players.findIndex(({ id }) => id === playerId);
      plan = {
        playerId,
        round,
        turnId,
        startedAt: performance.now(),
        // Bets come quicker than decisions, so a full table doesn't drag.
        thinkingMs:
          ((700 + index * 70 + Math.floor(Math.random() * 380)) *
            (turnId === null ? 0.5 : 1)) /
          blackjackMotionRate(this.fastMotion),
      };
      this.cpuPlan = plan;
    }
    return this.at(
      Math.max(plan.startedAt, this.readyAt) + plan.thinkingMs,
      run,
    );
  }

  private advanceSettlement() {
    const previous = this.view;
    const { dealer } = this.game.snapshot;
    let beat = 0;
    switch (this.settlement) {
      case "dealer":
        if (this.dealerVisible < dealer.length) {
          this.dealerVisible += 1;
          beat =
            this.dealerVisible < dealer.length
              ? dealerDrawBeatMs
              : payoutBeatMs;
        } else {
          this.settlement = "results";
          beat = resultsHoldMs;
        }
        break;
      case "results":
        this.settlement = "clearing";
        break;
      case "clearing":
        this.settlement = null;
        break;
      case null:
        return false;
    }
    this.recordChange(previous, null, beat);
    return true;
  }

  get canAct() {
    return this.humanTurn?.turnId === this.turnId && this.remainingMs !== 0;
  }

  apply(playerId: string, request: BlackjackCommand) {
    const previous = this.view;
    const { round, turn } = this.game.snapshot;
    switch (request.type) {
      case "blackjack_bet":
        if (
          request.round !== round ||
          !this.game.placeBet(playerId, request.bet)
        )
          return false;
        this.recordChange(previous, null, this.beginSettlement(previous.phase));
        return true;
      case "blackjack_act":
        if (
          !turn ||
          request.turnId !== this.turnId ||
          !this.game.act(playerId, request.action)
        ) {
          return false;
        }
        this.humanTurn = null;
        this.turnId += 1;
        this.recordChange(
          previous,
          {
            type: "action",
            playerId,
            handIndex: turn.handIndex,
            action: request.action,
          },
          this.beginSettlement(previous.phase),
        );
        return true;
      case "blackjack_next_round":
        if (
          this.settlement ||
          request.round !== round ||
          !this.game.nextRound()
        )
          return false;
        for (const id of this.pendingPlayers) this.game.addPlayer(id);
        this.pendingPlayers.clear();
        this.dealerVisible = 1;
        this.turnId += 1;
        this.recordChange(previous);
        return true;
    }
  }

  withdraw(playerId: string) {
    if (this.pendingPlayers.delete(playerId)) {
      this.nicknames.delete(playerId);
      return;
    }
    const previous = this.view;
    if (!this.game.withdraw(playerId)) return;
    this.nicknames.delete(playerId);
    if (previous.turn?.playerId === playerId) {
      this.humanTurn = null;
      this.turnId += 1;
    }
    this.recordChange(previous, null, this.beginSettlement(previous.phase));
  }
}
