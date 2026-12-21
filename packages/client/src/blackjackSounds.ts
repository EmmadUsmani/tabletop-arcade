import {
  openingCardFlightMs,
  openingCardStaggerMs,
  type TableStep,
} from "@tabletop-arcade/shared";
import type { Sound } from "./sound";

export function blackjackSounds({ kind, duration, after }: TableStep) {
  const cues: { clip: Sound; at: number }[] = [];
  const cue = (clip: Sound, at = 0) => cues.push({ clip, at });
  const dealCard = (at: number, flight: number, faceUp: boolean) => {
    cue("slide", at);
    if (faceUp) cue("flip", at + flight * 0.5);
  };
  const stackChips = () => cue("stack", duration * 0.85);

  switch (kind) {
    case "deal": {
      const count =
        after.dealer.length +
        after.players.reduce(
          (total, { hands }) => total + (hands[0]?.cards.length ?? 0),
          0,
        );
      for (let index = 0; index < count; index += 1) {
        // The dealer's hole card travels last and stays face down.
        dealCard(
          index * openingCardStaggerMs,
          openingCardFlightMs,
          index < count - 1,
        );
      }
      break;
    }
    case "reveal":
      cue("flip", duration * 0.3);
      break;
    case "bet":
    case "split":
      cue(kind);
      if (kind === "split") cue("bet");
      stackChips();
      break;
    case "hit":
    case "double":
    case "dealer-hit":
    case "split-deal":
      if (kind === "hit" || kind === "dealer-hit") cue("hit");
      if (kind === "double") {
        cue("double");
        stackChips();
      }
      dealCard(0, duration, true);
      break;
    case "payout":
      cue("payout");
      cue("win");
      stackChips();
      break;
    case "push":
      cue("push");
      stackChips();
      break;
    case "collect":
      cue("loss");
      stackChips();
      break;
    case "shuffle":
    case "blackjack":
    case "stand":
    case "bust":
    case "discard":
      cue(kind);
      break;
  }
  return cues.sort((a, b) => a.at - b.at);
}
