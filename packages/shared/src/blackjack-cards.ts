export const cardSuits = ["clubs", "diamonds", "hearts", "spades"] as const;
export const cardRanks = [
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
] as const;
const deckCount = 6;
export const blackjackShoeSize =
  deckCount * cardSuits.length * cardRanks.length;

export interface BlackjackCard {
  readonly suit: (typeof cardSuits)[number];
  readonly rank: (typeof cardRanks)[number];
}

export function cardValue({ rank }: BlackjackCard): number {
  if (rank === "A") return 1;
  if (rank === "J" || rank === "Q" || rank === "K") return 10;
  return Number(rank);
}

export function blackjackTotal(cards: readonly BlackjackCard[]) {
  const minimum = cards.reduce((total, card) => total + cardValue(card), 0);
  const soft = minimum <= 11 && cards.some((card) => card.rank === "A");
  return { total: minimum + (soft ? 10 : 0), soft };
}

export class BlackjackShoe {
  private remaining: BlackjackCard[];
  private discards: BlackjackCard[] = [];
  private inPlay: BlackjackCard[] = [];
  private shuffles = 0;

  constructor(
    private readonly random: () => number = Math.random,
    openingCards: readonly BlackjackCard[] = [],
  ) {
    this.remaining = this.freshCards();
    const openingDraws = openingCards.map(({ suit, rank }) => {
      const index = this.remaining.findIndex(
        (card) => card.suit === suit && card.rank === rank,
      );
      const card = this.remaining[index];
      if (!card) throw new Error("Opening cards must fit in the shoe");
      this.remaining.splice(index, 1);
      return card;
    });
    this.remaining.push(...openingDraws.reverse());
  }

  get shuffleCount() {
    return this.shuffles;
  }

  get remainingCount() {
    return this.remaining.length;
  }

  discardCount(includeCurrentHand: boolean) {
    return this.discards.length + (includeCurrentHand ? this.inPlay.length : 0);
  }

  startRound() {
    if (this.remaining.length < blackjackShoeSize / 4) {
      this.remaining = this.freshCards();
      this.discards = [];
    } else {
      this.discards.push(...this.inPlay);
    }
    this.inPlay = [];
  }

  draw(): BlackjackCard {
    // If a long round reaches the end of the shoe, only recycle cards from
    // earlier rounds. Cards already on the table stay out of the draw pile.
    if (this.remaining.length === 0) {
      this.remaining = this.shuffle(this.discards);
      this.discards = [];
    }
    const card = this.remaining.pop();
    if (!card) throw new Error("Blackjack shoe exhausted");
    this.inPlay.push(card);
    return card;
  }

  private freshCards() {
    return this.shuffle(
      Array.from({ length: deckCount }, () =>
        cardSuits.flatMap((suit) => cardRanks.map((rank) => ({ suit, rank }))),
      ).flat(),
    );
  }

  private shuffle(cards: BlackjackCard[]) {
    for (let index = cards.length - 1; index > 0; index -= 1) {
      const other = Math.floor(this.random() * (index + 1));
      const card = cards[index];
      const otherCard = cards[other];
      if (!card || !otherCard) {
        throw new RangeError("Blackjack shuffle needs random values in [0, 1)");
      }
      cards[index] = otherCard;
      cards[other] = card;
    }
    this.shuffles += 1;
    return cards;
  }
}
