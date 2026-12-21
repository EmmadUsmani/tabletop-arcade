import type {
  BlackjackCard,
  BlackjackView,
  HandLocation,
  TableStep,
} from "@tabletop-arcade/shared";
import { MathUtils } from "three";

export type Point = [number, number, number];
export const shoePosition: Point = [1.14, 0.035, -2.12];
export const trayPosition: Point = [-1.1, 0.08, -2.14];
export const discardPosition: Point = [1.85, 0.071, -1.74];
export const dealerPosition: Point = [0, 0, -1.68];
export const stackPosition: Point = [0.84, 0, 0.19];
export const seatAngles = [0, 38, -38, 76, -76, 112, -112].map(
  MathUtils.degToRad,
);

export const pileCardScale = 0.35;
export const roomCardThickness = 0.085;
const cardLayerSpacing = 0.00155;

export function pileCardPose(pile: "shoe" | "discard", index: number) {
  const layer = Math.max(0, index);
  const [x, y, z] = pile === "shoe" ? shoePosition : discardPosition;
  const spread = pile === "discard" ? 0.027 : 0.003;
  return {
    position: [
      x + Math.sin(layer * 2.4) * spread,
      y + layer * cardLayerSpacing,
      z + Math.cos(layer * 2.4) * spread,
    ] satisfies Point,
    angle: pile === "shoe" ? -0.2 : Math.sin(layer * 1.2) * 0.17,
    scale: pileCardScale,
  };
}

export const discardCardFlightMs = 310;

export function discardCardDelay(
  order: number,
  count: number,
  duration: number,
) {
  return (order * (duration - discardCardFlightMs)) / Math.max(1, count - 1);
}

export function seatPosition(angle: number): Point {
  return [3.07 * Math.sin(angle), 0, 1.91 * Math.cos(angle)];
}

function atSeat([x, y, z]: Point, angle: number): Point {
  const [seatX, , seatZ] = seatPosition(angle);
  return [
    seatX + x * Math.cos(angle) + z * Math.sin(angle),
    y,
    seatZ + z * Math.cos(angle) - x * Math.sin(angle),
  ];
}

export function handOffset(index: number, handCount: number) {
  const gap = Math.min(0.98, 2.04 / handCount);
  return (index - (handCount - 1) / 2) * gap;
}

function wagerPosition(index: number, handCount: number): Point {
  return handCount === 1
    ? [0.46, 0, -0.62]
    : [handOffset(index, handCount), 0, -0.6];
}

export function chipLocation(
  view: BlackjackView,
  hand: HandLocation,
  location: TableStep["transfers"][number]["from"],
): Point {
  if (location === "tray") return trayPosition;
  const index = view.players.findIndex(({ id }) => id === hand.playerId);
  const angle = seatAngles[index] ?? 0;
  const count = view.players[index]?.hands.length ?? 1;
  const point =
    location === "stack" ? stackPosition : wagerPosition(hand.handIndex, count);
  return atSeat(point, angle);
}

export type CardPose = {
  key: string;
  hand: HandLocation | "dealer";
  index: number;
  card: BlackjackCard | null;
  position: Point;
  angle: number;
  scale: number;
};

function cardKey(hand: CardPose["hand"], index: number) {
  return hand === "dealer"
    ? `dealer:${index}`
    : `${hand.playerId}:${hand.handIndex}:${index}`;
}

export function cardLayout(view: BlackjackView): CardPose[] {
  const layout: CardPose[] = [];
  function fan(
    hand: CardPose["hand"],
    cards: (BlackjackCard | null)[],
    scale: number,
    handX: number,
    seatAngle: number,
    doubled = false,
    maxSpread = 0.67,
  ) {
    const spacing = Math.min(
      scale * 0.33,
      maxSpread / Math.max(1, cards.length - 1),
    );
    for (const [index, card] of cards.entries()) {
      const offset = index - (cards.length - 1) / 2;
      const sideways = doubled && index === cards.length - 1;
      const x = handX + offset * spacing;
      const y = 0.035 + index * 0.009;
      const z = -offset * 0.022 + (sideways ? 0.52 * scale : 0);
      layout.push({
        key: cardKey(hand, index),
        hand,
        index,
        card,
        position:
          hand === "dealer"
            ? [x, y, dealerPosition[2] + z]
            : atSeat([x, y, -0.16 + z], seatAngle),
        angle:
          seatAngle +
          (sideways
            ? Math.PI / 2
            : MathUtils.clamp(-offset * 0.13, -0.41, 0.41)),
        scale,
      });
    }
  }

  for (const [index, { id, hands }] of view.players.entries()) {
    const scale = hands.length <= 2 ? 0.42 : 1.04 / hands.length;
    for (const [handIndex, hand] of hands.entries()) {
      fan(
        { playerId: id, handIndex },
        hand.cards,
        scale,
        handOffset(handIndex, hands.length),
        seatAngles[index] ?? 0,
        hand.doubled,
        hands.length === 1 ? 0.67 : scale * 0.9,
      );
    }
  }
  fan("dealer", view.dealer, 0.47, 0, 0);
  return layout;
}

export function sourceCardKey(card: CardPose, step: TableStep) {
  const split = step.after.change;
  if (
    step.kind !== "split" ||
    split?.type !== "action" ||
    card.hand === "dealer" ||
    card.hand.playerId !== split.playerId
  )
    return card.key;
  if (card.hand.handIndex === split.handIndex + 1) {
    return cardKey({ playerId: split.playerId, handIndex: split.handIndex }, 1);
  }
  if (card.hand.handIndex > split.handIndex + 1) {
    return cardKey(
      { playerId: split.playerId, handIndex: card.hand.handIndex - 1 },
      card.index,
    );
  }
  return card.key;
}
