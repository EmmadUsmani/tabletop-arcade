/** Draws every piece of pixel art and saves it for the game. Run `bun tools/art/bake.ts`. */
import { mkdirSync } from "node:fs";
import { fillPalette } from "../../packages/client/src/world/ramps";
import { carriageArt } from "./carriages";
import { countryArt } from "./country";
import { bakeCritters } from "./critters";
import type { Pixels } from "./pixels";
import { stationArt } from "./station";

const out = new URL("../../packages/client/public/art/", import.meta.url)
  .pathname;
const previews = process.env.PREVIEW;
mkdirSync(out, { recursive: true });
if (previews) mkdirSync(previews, { recursive: true });
const palette = new Uint8Array(64 * 8 * 4);
fillPalette(palette, "card", "dusk", "dusk", 0);

const only = process.argv.slice(2);
const jobs: Record<string, () => Pixels> = {
  critters: bakeCritters,
  ...carriageArt,
  ...countryArt,
  ...stationArt,
};
for (const [name, draw] of Object.entries(jobs)) {
  if (only.length && !only.includes(name)) continue;
  const sheet = draw();
  sheet.save(`${out}${name}.png`);
  if (previews) {
    const set =
      name.includes("billiard") || name === "highlands"
        ? ["billiard", "night"]
        : name.includes("hockey") || name === "riviera"
          ? ["hockey", "noon"]
          : ["card", "dusk"];
    fillPalette(
      palette,
      set[0] as "card",
      set[1] as "dusk",
      set[1] as "dusk",
      0,
    );
    sheet.preview(`${previews}/${name}.png`, palette);
  }
  console.log(name, sheet.width, sheet.height);
}
