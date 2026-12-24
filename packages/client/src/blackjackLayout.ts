import type {
  BlackjackCard,
  BlackjackView,
  HandLocation,
  TableStep,
} from "@tabletop-arcade/shared";
import { MathUtils, type PerspectiveCamera } from "three";

export type Point = [number, number, number];
export const shoePosition: Point = [1.29, 0.035, -2.54];
export const trayPosition: Point = [-1.24, 0.08, -2.56];
export const discardPosition: Point = [2.1, 0.071, -2.11];
export const dealerPosition: Point = [0, 0, -2.05];
export const stackPosition: Point = [0.91, 0, 0.23];
export const seatAngles = [0, 38, -38, 76, -76, 112, -112].map(
  MathUtils.degToRad,
);

export function positionBlackjackCamera(
  camera: PerspectiveCamera,
  angle: number,
  width: number,
  height: number,
) {
  const aspect = width / height;
  const halfWidth = MathUtils.degToRad(aspect < 1 ? 30 : 26.5);
  const fitHeight = 2 * Math.atan(Math.tan(halfWidth) / aspect);
  const side = Math.sin(angle);
  camera.position.set(side * 1.4, 7.6, 8.85);
  camera.lookAt(0, 0, -0.18);
  // The long axis extends toward the camera at the end seats.
  camera.fov = Math.max(41 + 1.5 * side ** 2, MathUtils.radToDeg(fitHeight));
  camera.setViewOffset(width, height, 0, height * 0.018, width, height);
}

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

// Small parties take the front stalls. Keep every hand upright for both players.
export function station(index: number, count: number) {
  if (count <= 3)
    return {
      position: [
        (index - (count - 1) / 2) * (count === 2 ? 4.09 : 2.89),
        0,
        count === 3 && index !== 1 ? 1.08 : 1.66,
      ] as Point,
      angle: 0,
    };
  const angle = seatAngles[index] ?? 0;
  return { position: seatPosition(angle), angle };
}
export function seatPosition(angle: number): Point {
  return [3.82 * Math.sin(angle), 0, 2.43 * Math.cos(angle)];
}

export function atSeat(
  [x, y, z]: Point,
  angle: number,
  center = seatPosition(angle),
): Point {
  const [seatX, , seatZ] = center;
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

export function wagerPosition(
  index: number,
  handCount: number,
  players = 7,
): Point {
  return handCount === 1
    ? players <= 3
      ? [0.92, 0, -0.71]
      : [0.46, 0, -0.62]
    : [handOffset(index, handCount), 0, -0.6];
}

export function chipLocation(
  view: BlackjackView,
  hand: HandLocation,
  location: TableStep["transfers"][number]["from"],
): Point {
  if (location === "tray") return trayPosition;
  const index = view.players.findIndex(({ id }) => id === hand.playerId);
  const { angle, position } = station(index, view.players.length);
  const count = view.players[index]?.hands.length ?? 1;
  const point =
    location === "stack"
      ? stackPosition
      : wagerPosition(hand.handIndex, count, view.players.length);
  return atSeat(point, angle, position);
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
    center?: Point,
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
            : atSeat([x, y, -0.16 + z], seatAngle, center),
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
    const compact = view.players.length <= 3;
    const { position, angle } = station(index, view.players.length);
    const scale =
      hands.length === 1 && compact
        ? 0.728
        : hands.length <= 2
          ? 0.46
          : 1.04 / hands.length;
    for (const [handIndex, hand] of hands.entries()) {
      fan(
        { playerId: id, handIndex },
        hand.cards,
        scale,
        handOffset(handIndex, hands.length),
        angle,
        hand.doubled,
        hands.length === 1 ? 0.78 : scale * 0.9,
        position,
      );
    }
  }
  fan("dealer", view.dealer, 0.56, 0, 0);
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
