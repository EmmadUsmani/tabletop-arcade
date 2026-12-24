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
export const stackPosition: Point = [0.94, 0, 0.26];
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
  const halfWidth = MathUtils.degToRad(aspect < 1 ? 30 : 28.6);
  const fitHeight = 2 * Math.atan(Math.tan(halfWidth) / aspect);
  const side = Math.sin(angle);
  camera.position.set(side * 9.4, 6.05, Math.cos(angle) * 8.75);
  camera.lookAt(0, 0, 0);
  // The long axis extends toward the camera at the end seats.
  camera.fov = Math.max(37 + 9 * side ** 2, MathUtils.radToDeg(fitHeight));
  camera.setViewOffset(width, height, 0, height * 0.052, width, height);
}

export const pileCardScale = 0.42;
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
  return [3.82 * Math.sin(angle), 0, 2.43 * Math.cos(angle)];
}

export function atSeat([x, y, z]: Point, angle: number): Point {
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

export function wagerPosition(index: number, handCount: number): Point {
  return handCount === 1
    ? [0.79, 0, -0.42]
    : [handOffset(index, handCount), 0, -0.8];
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
    maxSpread = 0.78,
  ) {
    const spacing = Math.min(
      scale * 0.36,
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
    const scale =
      hands.length === 1 ? 0.6 : hands.length === 2 ? 0.52 : 1.3 / hands.length;
    for (const [handIndex, hand] of hands.entries()) {
      fan(
        { playerId: id, handIndex },
        hand.cards,
        scale,
        handOffset(handIndex, hands.length),
        seatAngles[index] ?? 0,
        hand.doubled,
        hands.length === 1 ? 0.62 : scale * 0.9,
      );
    }
  }
  fan("dealer", view.dealer, 0.62, 0, 0);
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

/** Where the seated pieces stand, just outside the rail. */
export function pawnPosition(angle: number): Point {
  // Side seats fan toward the far rail, where you can see their faces.
  const turn = Math.abs(angle);
  const shown = turn < 0.1 ? 0 : turn < 1 ? 1.02 : turn < 1.6 ? 1.5 : 1.98;
  const bearing = Math.sign(angle) * shown;
  return [6.6 * Math.sin(bearing), -1.42, 4.75 * Math.cos(bearing)];
}

/** A player's piece on the felt, in seat coordinates. */
export function pieceSpot(angle: number, handCount: number): Point {
  if (Math.abs(angle) > 1) return [0.1, 0, 0.98];
  return [handCount > 1 ? -1.2 : -0.98, 0, handCount > 1 ? 0.3 : 0.12];
}
