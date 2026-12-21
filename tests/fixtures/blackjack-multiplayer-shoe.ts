import {
  type BlackjackCard,
  BlackjackShoe,
} from "../../packages/shared/src/blackjack-cards";

const cards: BlackjackCard[] = [
  // Rae, both CPUs, Lee and the dealer get one card per pass.
  { rank: "9", suit: "hearts" },
  { rank: "3", suit: "clubs" },
  { rank: "J", suit: "diamonds" },
  { rank: "10", suit: "spades" },
  { rank: "Q", suit: "hearts" },
  { rank: "3", suit: "diamonds" },
  { rank: "5", suit: "hearts" },
  { rank: "K", suit: "clubs" },
  { rank: "9", suit: "clubs" },
  { rank: "9", suit: "diamonds" },
  // Rae hits to 20 and CPU 1 hits to 18. The dealer stands on 19.
  { rank: "8", suit: "spades" },
  { rank: "10", suit: "diamonds" },
];

const drawFromShoe = BlackjackShoe.prototype.draw;
const nextDraw = new WeakMap<BlackjackShoe, number>();
const startRound = BlackjackShoe.prototype.startRound;

// Repeat the same deal each hand in the dedicated Playwright server process.
BlackjackShoe.prototype.startRound = function () {
  startRound.call(this);
  nextDraw.set(this, 0);
};

BlackjackShoe.prototype.draw = function () {
  const index = nextDraw.get(this) ?? 0;
  const card = cards[index];
  if (!card) throw new Error("Multiplayer test exhausted its cards");
  drawFromShoe.call(this);
  nextDraw.set(this, index + 1);
  return card;
};
