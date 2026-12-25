import type { Props } from "../scenes/Theatre";
import type { Sheet } from "../world/art";
import { buildBlackjackTable } from "./blackjackTable";
import { CardLayer } from "./cards";
import { ChipLayer } from "./chips";
import { ContactLayer } from "./contact";
import { buildHockeyTable, buildMallet, buildPuck } from "./hockeyTable";
import { buildBalls, buildCue, buildPoolTable } from "./poolTable";

export function buildProps(
  name: keyof Props,
  critters: Sheet,
): Props[keyof Props] {
  if (name === "card")
    return {
      table: buildBlackjackTable(),
      cards: new CardLayer(critters.pixels),
      chips: new ChipLayer(),
      contact: new ContactLayer(160, 0.5),
    };
  if (name === "billiard")
    return {
      table: buildPoolTable(),
      balls: buildBalls(),
      cue: buildCue(),
      contact: new ContactLayer(24, 0.72),
    };
  const { group, goalLights } = buildHockeyTable();
  return {
    table: group,
    goalLights,
    puck: buildPuck(),
    mallets: [buildMallet("#e0562a"), buildMallet("#1f8f90")],
    contact: new ContactLayer(8, 0.55, 0.0012),
  };
}
