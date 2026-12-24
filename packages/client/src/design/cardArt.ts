import { CanvasTexture, SRGBColorSpace } from "three";
import { display, ink } from "./palette";
import { drawSuit, type Suit } from "./suits";

const width = 384;
const height = 576;
const red = "#f0412e";
const cache = new Map<string, CanvasTexture>();

function crown(pen: CanvasRenderingContext2D, rank: string) {
  // One headpiece per court card, built from the same blocks as the pieces.
  pen.save();
  pen.translate(width / 2, 236);
  if (rank === "K") {
    pen.beginPath();
    pen.moveTo(-92, 58);
    pen.lineTo(-104, -34);
    pen.lineTo(-50, 8);
    pen.lineTo(0, -66);
    pen.lineTo(50, 8);
    pen.lineTo(104, -34);
    pen.lineTo(92, 58);
    pen.closePath();
    pen.lineJoin = "round";
    pen.lineWidth = 16;
    pen.stroke();
    pen.fill();
    for (const [x, y] of [
      [-104, -50],
      [0, -86],
      [104, -50],
    ] as const) {
      pen.beginPath();
      pen.arc(x, y, 18, 0, 2 * Math.PI);
      pen.fill();
    }
  } else if (rank === "Q") {
    pen.lineWidth = 20;
    pen.beginPath();
    pen.arc(0, 60, 96, Math.PI, 2 * Math.PI);
    pen.stroke();
    for (let index = 0; index < 5; index++) {
      const angle = Math.PI * (1 + index / 4);
      const size = index === 2 ? 27 : index % 2 ? 20 : 16;
      pen.beginPath();
      pen.arc(
        Math.cos(angle) * 100,
        60 + Math.sin(angle) * 100 - (index === 2 ? 14 : 0),
        size,
        0,
        2 * Math.PI,
      );
      pen.fill();
    }
  } else {
    pen.beginPath();
    pen.arc(0, 46, 86, Math.PI, 2 * Math.PI);
    pen.closePath();
    pen.fill();
    pen.beginPath();
    pen.roundRect(-112, 36, 224, 30, 15);
    pen.fill();
    pen.beginPath();
    pen.ellipse(66, -44, 20, 66, 0.55, 0, 2 * Math.PI);
    pen.fill();
  }
  pen.restore();
}

function draw(rank: string, suit?: Suit) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("A 2D canvas is required to draw the cards.");
  if (!suit) {
    // Card back: the board, folded into a card.
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, width, height);
    pen.beginPath();
    pen.roundRect(24, 24, width - 48, height - 48, 40);
    pen.clip();
    pen.fillStyle = "#ffd23f";
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = "#ff8a3c";
    const cell = 48;
    for (let row = 0; row < 12; row++)
      for (let column = 0; column < 8; column++)
        if ((row + column) % 2 === 0)
          pen.fillRect(column * cell, row * cell, cell, cell);
    pen.fillStyle = "#ffffff";
    pen.beginPath();
    pen.arc(width / 2, height / 2, 104, 0, 2 * Math.PI);
    pen.fill();
    // The house pawn.
    pen.fillStyle = red;
    pen.beginPath();
    pen.arc(width / 2, height / 2 - 30, 36, 0, 2 * Math.PI);
    pen.fill();
    pen.beginPath();
    pen.moveTo(width / 2 - 18, height / 2);
    pen.quadraticCurveTo(
      width / 2 - 20,
      height / 2 + 44,
      width / 2 - 56,
      height / 2 + 66,
    );
    pen.lineTo(width / 2 + 56, height / 2 + 66);
    pen.quadraticCurveTo(
      width / 2 + 20,
      height / 2 + 44,
      width / 2 + 18,
      height / 2,
    );
    pen.fill();
  } else {
    const color = suit === "hearts" || suit === "diamonds" ? red : ink;
    pen.fillStyle = "#ffffff";
    pen.fillRect(0, 0, width, height);
    pen.fillStyle = color;
    pen.strokeStyle = color;
    pen.textAlign = "center";
    pen.textBaseline = "alphabetic";
    // Hands overlap, so the top-left index carries the whole card.
    pen.font = `${rank === "10" ? 142 : 172}px ${display}`;
    if (rank === "10") {
      pen.save();
      pen.translate(100, 152);
      pen.scale(0.82, 1);
      pen.fillText(rank, 0, 0);
      pen.restore();
    } else pen.fillText(rank, 88, 156);
    drawSuit(pen, suit, 88, 226, 92);
    if (rank === "J" || rank === "Q" || rank === "K") {
      pen.save();
      pen.translate(44, 96);
      crown(pen, rank);
      pen.restore();
      drawSuit(pen, suit, 236, 472, 126);
    } else drawSuit(pen, suit, 252, 420, rank === "A" ? 236 : 214);
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** Card faces are drawn once and shared by every deal. */
export function cardTexture(rank: string, suit?: Suit) {
  const key = suit ? `${rank}${suit}` : "back";
  let texture = cache.get(key);
  if (!texture) {
    texture = draw(rank, suit);
    cache.set(key, texture);
  }
  return texture;
}
