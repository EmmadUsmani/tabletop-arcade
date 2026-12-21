import {
  type BlackjackCard,
  BlackjackShoe,
} from "../../packages/shared/src/blackjack-cards";

const openingCards: BlackjackCard[] = [
  // Rae, Lee and the dealer each get one card per pass.
  { rank: "8", suit: "hearts" },
  { rank: "10", suit: "clubs" },
  { rank: "10", suit: "spades" },
  { rank: "8", suit: "diamonds" },
  { rank: "7", suit: "clubs" },
  { rank: "7", suit: "spades" },
  // Split, double the first hand, then split the second and third hands.
  { rank: "3", suit: "clubs" },
  { rank: "8", suit: "spades" },
  { rank: "K", suit: "diamonds" },
  { rank: "2", suit: "hearts" },
  { rank: "8", suit: "clubs" },
  { rank: "10", suit: "diamonds" },
  { rank: "8", suit: "hearts" },
];

const drawFromShoe = BlackjackShoe.prototype.draw;
const nextDraw = new WeakMap<BlackjackShoe, number>();

// This preload runs only in the dedicated Playwright server process.
BlackjackShoe.prototype.draw = function () {
  const index = nextDraw.get(this) ?? 0;
  const card = openingCards[index];
  if (!card) throw new Error("Split test exhausted its opening cards");
  drawFromShoe.call(this);
  nextDraw.set(this, index + 1);
  return card;
};
