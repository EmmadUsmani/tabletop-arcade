import {
  BlackjackGame,
  type BlackjackView,
  type ClientMessage,
  type RoomPlayer,
  type RoomSettings,
} from "@tabletop-arcade/shared";

export type BlackjackRequest = Extract<
  ClientMessage,
  { type: "blackjack_bet" | "blackjack_act" | "blackjack_next_round" }
>;

export class RoomBlackjack {
  private game: BlackjackGame;
  private nicknames: Map<string, string>;
  private turnId = 1;

  constructor(players: RoomPlayer[], hands: RoomSettings["hands"]) {
    this.game = new BlackjackGame(
      players.map(({ id }) => id),
      hands,
    );
    this.nicknames = new Map(players.map(({ id, nickname }) => [id, nickname]));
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

  apply(playerId: string, request: BlackjackRequest) {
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
        this.turnId += 1;
        return true;
    }
  }

  withdraw(playerId: string) {
    if (this.game.withdraw(playerId)) this.turnId += 1;
  }
}
