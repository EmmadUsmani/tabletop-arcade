import { z } from "zod";
import { blackjackShoeSize, cardRanks, cardSuits } from "./blackjack-cards";
import {
  blackjackMaxBet,
  blackjackMaxHandsPerPlayer,
  blackjackMinBet,
  blackjackSeatCount,
  blackjackTurnMs,
} from "./blackjack-rules";

const cardSchema = z.strictObject({
  rank: z.enum(cardRanks),
  suit: z.enum(cardSuits),
});
const outcomeSchema = z.enum(["blackjack", "win", "push", "loss"]);
const blackjackPhaseSchema = z.enum([
  "betting",
  "playing",
  "dealer",
  "results",
  "clearing",
  "round_over",
  "finished",
]);
export const blackjackActionSchema = z.enum([
  "hit",
  "stand",
  "double",
  "split",
]);
export const blackjackRoundSchema = z.int().min(1).max(20);
export const blackjackBetSchema = z
  .int()
  .min(blackjackMinBet)
  .max(blackjackMaxBet);

const handSchema = z.strictObject({
  cards: z.array(cardSchema),
  doubled: z.boolean(),
  bet: z
    .int()
    .min(blackjackMinBet)
    .max(blackjackMaxBet * 2),
  outcome: outcomeSchema.nullable(),
});

export const blackjackViewSchema = z.strictObject({
  revision: z.int().nonnegative(),
  change: z
    .discriminatedUnion("type", [
      z.strictObject({ type: z.literal("reset") }),
      z.strictObject({
        type: z.literal("action"),
        playerId: z.uuid(),
        handIndex: z
          .int()
          .min(0)
          .max(blackjackMaxHandsPerPlayer - 1),
        action: blackjackActionSchema,
      }),
    ])
    .nullable(),
  phase: blackjackPhaseSchema,
  fastMotion: z.boolean(),
  shoeShuffles: z.int().nonnegative().default(0),
  shoeCards: z.int().min(0).max(blackjackShoeSize).default(blackjackShoeSize),
  discardedCards: z.int().min(0).max(blackjackShoeSize).default(0),
  bettingPlayerId: z.uuid().nullable(),
  round: blackjackRoundSchema,
  dealer: z.array(cardSchema.nullable()),
  players: z
    .array(
      z.strictObject({
        id: z.uuid(),
        nickname: z.string(),
        chips: z.int(),
        hands: z.array(handSchema).max(blackjackMaxHandsPerPlayer),
      }),
    )
    .min(1)
    .max(blackjackSeatCount),
  turn: z
    .strictObject({
      playerId: z.uuid(),
      handIndex: z
        .int()
        .min(0)
        .max(blackjackMaxHandsPerPlayer - 1),
      actions: z.array(blackjackActionSchema),
      id: z.int().positive(),
      remainingMs: z.int().min(0).max(blackjackTurnMs).nullable(),
    })
    .nullable(),
  standings: z.array(
    z.strictObject({
      playerId: z.uuid(),
      chips: z.int(),
      place: z.int().min(1).max(blackjackSeatCount),
    }),
  ),
});

export type BlackjackAction = z.infer<typeof blackjackActionSchema>;
export type BlackjackOutcome = z.infer<typeof outcomeSchema>;
export type BlackjackView = z.infer<typeof blackjackViewSchema>;
