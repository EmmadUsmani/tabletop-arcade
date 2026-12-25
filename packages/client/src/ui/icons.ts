import { type Passenger, passengers } from "@tabletop-arcade/shared";
import type { Sheets } from "../scenes/Theatre";
import { bitNames } from "../stage/Cast";
import { ballColors } from "../table/poolTable";
import { fillPalette, toneCount } from "../world/ramps";

/** Pixel pictures for the interface, coloured from the same palette. */
export const icons: Record<string, string> = {};

function toUrl(
  width: number,
  height: number,
  plot: (put: (x: number, y: number, color: string) => void) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext("2d");
  if (!c) return "";
  plot((x, y, color) => {
    c.fillStyle = color;
    c.fillRect(x, y, 1, 1);
  });
  return canvas.toDataURL();
}

export function drawIcons({ critters, bits }: Sheets) {
  const palette = new Uint8Array(64 * 8 * 4);
  fillPalette(palette, "card", "noon", "noon", 0);
  const color = (ramp: number, tone: number) => {
    const at =
      (ramp * toneCount + Math.min(7, Math.max(0, Math.round(tone)))) * 4;
    return `rgb(${palette[at]} ${palette[at + 1]} ${palette[at + 2]})`;
  };
  const cut = (
    sheet: typeof bits,
    u: number,
    v: number,
    w: number,
    h: number,
    lift = 0,
  ) =>
    toUrl(w, h, (put) => {
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const at = ((v + y) * sheet.pixels.width + u + x) * 4;
          const ramp = sheet.pixels.data[at] as number;
          if (ramp)
            put(
              x,
              y,
              color(ramp, (sheet.pixels.data[at + 1] as number) / 32 + lift),
            );
        }
    });
  for (const [index, name] of bitNames.entries())
    icons[name] = cut(bits, index * 16, 0, 16, 16);
  for (const look of ["badger", ...passengers] as (Passenger | "badger")[]) {
    // The sheet lists passengers in its own order.
    const row = [
      "badger",
      "fox",
      "bear",
      "hare",
      "owl",
      "cat",
      "frog",
      "walrus",
      "mouse",
    ].indexOf(look);
    icons[look] = cut(critters, 8, row * 112 + 14, 76, 72, 1.2);
    icons[`${look}-happy`] = cut(
      critters,
      92 * 2 + 8,
      row * 112 + 14,
      76,
      72,
      1.2,
    );
    icons[`${look}-sad`] = cut(
      critters,
      92 * 3 + 8,
      row * 112 + 14,
      76,
      72,
      1.2,
    );
  }
  for (const [number, base] of ballColors.entries())
    icons[`ball${number}`] = toUrl(11, 11, (put) => {
      for (let y = 0; y < 11; y++)
        for (let x = 0; x < 11; x++) {
          const d = Math.hypot(x - 5, y - 5);
          if (d > 5.4) continue;
          const stripe = number > 8 && Math.abs(y - 5) > 2.4;
          const label = number > 0 && d < 2.3;
          const shine = x + y < 6 && d > 2.6 && d < 4.2;
          put(
            x,
            y,
            d > 4.5 ? "#1b1024" : label || stripe || shine ? "#fff4dc" : base,
          );
        }
    });
}
