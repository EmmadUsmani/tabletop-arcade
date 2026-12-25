import type {
  BlackjackCard,
  BlackjackView,
  HandLocation,
  TableStep,
} from "@tabletop-arcade/shared";
import { cardWidth } from "../table/cards";

/** Everything here is in metres on the cloth, with the dealer at negative z. */
export type Spot = { x: number; z: number; turn: number };
export type Place = {
  x: number;
  y: number;
  z: number;
  turn: number;
  scale: number;
};

export const dealerHand: Spot = { x: 0, z: -0.4, turn: 0 };
export const shoe: Place = {
  x: 0.37,
  y: 0.062,
  z: -0.5,
  turn: -0.5,
  scale: 0.92,
};
export const discards: Place = {
  x: -0.37,
  y: 0.004,
  z: -0.5,
  turn: 0.35,
  scale: 0.92,
};
export const tray: Spot = { x: 0, z: -0.575, turn: 0 };
export const you: Spot = { x: 0, z: 0.395, turn: 0 };
export const yourBet: Spot = { x: 0, z: 0.155, turn: 0 };
export const yourBank: Spot = { x: 0.46, z: 0.42, turn: 0 };

/** The other players line the far side, in turn order from left to right. */
export function farSeat(index: number, count: number): Spot {
  const left = Math.floor(count / 2);
  const gap = count <= 4 ? 0.4 : 0.31;
  const first = count <= 4 ? 0.56 : 0.5;
  const x =
    index < left
      ? -first - (left - 1 - index) * gap
      : first + (index - left) * gap;
  return {
    x,
    z: -0.27 + Math.max(0, Math.abs(x) - 0.75) * 0.12,
    turn: -x * 0.16,
  };
}

export type Seating = { me: number; count: number };
export function seating(view: BlackjackView, playerId: string): Seating {
  return {
    me: view.players.findIndex(({ id }) => id === playerId),
    count: view.players.length,
  };
}

export function seatSpot(player: number, { me, count }: Seating): Spot {
  if (player === me) return you;
  // Turn order runs on from the player after you.
  const after = me < 0 ? player : (player - me - 1 + count) % count;
  return farSeat(after, me < 0 ? count : count - 1);
}

const nudge = (spot: Spot, along: number, towards: number): Spot => ({
  x: spot.x + along * Math.cos(spot.turn) + towards * Math.sin(spot.turn),
  z: spot.z - along * Math.sin(spot.turn) + towards * Math.cos(spot.turn),
  turn: spot.turn,
});

export function handSpot(
  player: number,
  hand: number,
  hands: number,
  seats: Seating,
): Spot {
  const seat = seatSpot(player, seats);
  const mine = player === seats.me;
  const gap = mine ? (hands > 2 ? 0.27 : 0.36) : hands > 2 ? 0.1 : 0.13;
  return nudge(seat, (hand - (hands - 1) / 2) * gap, 0);
}

export function betSpot(
  player: number,
  hand: number,
  hands: number,
  seats: Seating,
): Spot {
  const mine = player === seats.me;
  if (mine)
    return hands === 1
      ? yourBet
      : nudge(handSpot(player, hand, hands, seats), 0, -0.21);
  return nudge(handSpot(player, hand, hands, seats), 0, 0.145);
}

export function bankSpot(player: number, seats: Seating): Spot {
  if (player === seats.me) return yourBank;
  return nudge(seatSpot(player, seats), 0.115, 0.06);
}

export type CardPose = Place & {
  key: string;
  hand: HandLocation | "dealer";
  index: number;
  card: BlackjackCard | null;
};

function cardKey(hand: CardPose["hand"], index: number) {
  return hand === "dealer"
    ? `dealer:${index}`
    : `${hand.playerId}:${hand.handIndex}:${index}`;
}

export function cardLayout(view: BlackjackView, playerId: string): CardPose[] {
  const seats = seating(view, playerId);
  const poses: CardPose[] = [];
  const fan = (
    hand: CardPose["hand"],
    cards: (BlackjackCard | null)[],
    spot: Spot,
    scale: number,
    room: number,
    sideways: boolean,
    mine = false,
  ) => {
    const width = cardWidth * scale;
    const step = Math.min(
      width * (hand === "dealer" ? 1.06 : mine ? 0.56 : 0.42),
      room / Math.max(1, cards.length - 1),
    );
    for (const [index, card] of cards.entries()) {
      const offset = index - (cards.length - 1) / 2;
      const crossed = sideways && index === cards.length - 1;
      const at = nudge(
        spot,
        offset * step,
        (crossed ? 0.045 * scale : 0) + index * 0.004 * scale,
      );
      poses.push({
        key: cardKey(hand, index),
        hand,
        index,
        card,
        x: at.x,
        y: 0.0016 + index * 0.0024,
        z: at.z,
        turn:
          spot.turn +
          (crossed ? Math.PI / 2 : hand === "dealer" ? 0 : -offset * 0.035),
        scale,
      });
    }
  };
  for (const [player, { id, hands }] of view.players.entries()) {
    const mine = player === seats.me;
    for (const [handIndex, hand] of hands.entries())
      fan(
        { playerId: id, handIndex },
        hand.cards,
        handSpot(player, handIndex, hands.length, seats),
        mine ? (hands.length > 2 ? 1.12 : 1.6) : hands.length > 1 ? 0.78 : 1,
        mine ? (hands.length > 1 ? 0.15 : 0.4) : hands.length > 1 ? 0.05 : 0.14,
        hand.doubled,
        mine,
      );
  }
  fan("dealer", view.dealer, dealerHand, 1.02, 0.42, false);
  return poses;
}

/** The card a pose came from, following cards that move when a hand splits. */
export function sourceKey(card: CardPose, step: TableStep) {
  const split = step.after.change;
  if (
    step.kind !== "split" ||
    split?.type !== "action" ||
    card.hand === "dealer" ||
    card.hand.playerId !== split.playerId
  )
    return card.key;
  if (card.hand.handIndex === split.handIndex + 1)
    return cardKey({ playerId: split.playerId, handIndex: split.handIndex }, 1);
  if (card.hand.handIndex > split.handIndex + 1)
    return cardKey(
      { playerId: split.playerId, handIndex: card.hand.handIndex - 1 },
      card.index,
    );
  return card.key;
}
