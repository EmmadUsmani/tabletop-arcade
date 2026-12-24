import type { BlackjackCard } from "@tabletop-arcade/shared";

export type Suit = BlackjackCard["suit"];

/** The drawing calls that a canvas and a three.js Shape have in common. */
type Pen = {
  moveTo(x: number, y: number): unknown;
  lineTo(x: number, y: number): unknown;
  bezierCurveTo(
    a: number,
    b: number,
    c: number,
    d: number,
    x: number,
    y: number,
  ): unknown;
};

const round = 0.5523;

function circle(pen: Pen, x: number, y: number, r: number) {
  const k = r * round;
  pen.bezierCurveTo(x + k, y + r, x + r, y + k, x + r, y);
  pen.bezierCurveTo(x + r, y - k, x + k, y - r, x, y - r);
  pen.bezierCurveTo(x - k, y - r, x - r, y - k, x - r, y);
  pen.bezierCurveTo(x - r, y + k, x - k, y + r, x, y + r);
}

/** Our own plump suits, two units tall, centered on the origin, y up. */
export function traceSuit(pen: Pen, suit: Suit) {
  if (suit === "hearts") {
    pen.moveTo(0, -0.98);
    pen.bezierCurveTo(-0.24, -0.82, -1.04, -0.2, -1.04, 0.36);
    pen.bezierCurveTo(-1.04, 0.74, -0.78, 0.96, -0.5, 0.96);
    pen.bezierCurveTo(-0.26, 0.96, -0.08, 0.82, 0, 0.62);
    pen.bezierCurveTo(0.08, 0.82, 0.26, 0.96, 0.5, 0.96);
    pen.bezierCurveTo(0.78, 0.96, 1.04, 0.74, 1.04, 0.36);
    pen.bezierCurveTo(1.04, -0.2, 0.24, -0.82, 0, -0.98);
  } else if (suit === "diamonds") {
    pen.moveTo(0, 1.04);
    pen.bezierCurveTo(0.12, 1.04, 0.2, 0.92, 0.76, 0.14);
    pen.bezierCurveTo(0.84, 0.04, 0.84, -0.04, 0.76, -0.14);
    pen.bezierCurveTo(0.2, -0.92, 0.12, -1.04, 0, -1.04);
    pen.bezierCurveTo(-0.12, -1.04, -0.2, -0.92, -0.76, -0.14);
    pen.bezierCurveTo(-0.84, -0.04, -0.84, 0.04, -0.76, 0.14);
    pen.bezierCurveTo(-0.2, 0.92, -0.12, 1.04, 0, 1.04);
  } else if (suit === "spades") {
    pen.moveTo(0, 1.02);
    pen.bezierCurveTo(0.2, 0.8, 1.02, 0.28, 1.02, -0.26);
    pen.bezierCurveTo(1.02, -0.58, 0.8, -0.76, 0.54, -0.76);
    pen.bezierCurveTo(0.38, -0.76, 0.26, -0.69, 0.17, -0.58);
    pen.bezierCurveTo(0.19, -0.78, 0.28, -0.9, 0.42, -1.0);
    pen.lineTo(-0.42, -1.0);
    pen.bezierCurveTo(-0.28, -0.9, -0.19, -0.78, -0.17, -0.58);
    pen.bezierCurveTo(-0.26, -0.69, -0.38, -0.76, -0.54, -0.76);
    pen.bezierCurveTo(-0.8, -0.76, -1.02, -0.58, -1.02, -0.26);
    pen.bezierCurveTo(-1.02, 0.28, -0.2, 0.8, 0, 1.02);
  } else {
    pen.moveTo(-0.17, -0.42);
    pen.bezierCurveTo(-0.26, -0.55, -0.4, -0.62, -0.55, -0.62);
    pen.bezierCurveTo(-0.83, -0.62, -1.04, -0.42, -1.04, -0.15);
    pen.bezierCurveTo(-1.04, 0.13, -0.82, 0.34, -0.54, 0.33);
    pen.bezierCurveTo(-0.5, 0.33, -0.46, 0.32, -0.42, 0.31);
    pen.bezierCurveTo(-0.47, 0.39, -0.49, 0.47, -0.49, 0.55);
    pen.bezierCurveTo(-0.49, 0.81, -0.28, 1.02, 0, 1.02);
    pen.bezierCurveTo(0.28, 1.02, 0.49, 0.81, 0.49, 0.55);
    pen.bezierCurveTo(0.49, 0.47, 0.47, 0.39, 0.42, 0.31);
    pen.bezierCurveTo(0.46, 0.32, 0.5, 0.33, 0.54, 0.33);
    pen.bezierCurveTo(0.82, 0.34, 1.04, 0.13, 1.04, -0.15);
    pen.bezierCurveTo(1.04, -0.42, 0.83, -0.62, 0.55, -0.62);
    pen.bezierCurveTo(0.4, -0.62, 0.26, -0.55, 0.17, -0.42);
    pen.bezierCurveTo(0.18, -0.68, 0.27, -0.86, 0.42, -1.0);
    pen.lineTo(-0.42, -1.0);
    pen.bezierCurveTo(-0.27, -0.86, -0.18, -0.68, -0.17, -0.42);
  }
}

export function drawSuit(
  pen: CanvasRenderingContext2D,
  suit: Suit,
  x: number,
  y: number,
  size: number,
) {
  pen.save();
  pen.translate(x, y);
  pen.scale(size / 2, -size / 2);
  pen.beginPath();
  traceSuit(pen, suit);
  pen.closePath();
  pen.fill();
  pen.restore();
}

export function traceDisc(pen: Pen, x: number, y: number, r: number) {
  pen.moveTo(x, y + r);
  circle(pen, x, y, r);
}
