import type { RoomGame } from "@tabletop-arcade/shared";

// Hand-placed sprites, drawn in whole texels on a 72 x 52 grid.
type Sprite = RoomGame | "frog";
const sprites = new Map<Sprite, string>();

function sprite(game: Sprite) {
  const src = sprites.get(game);
  if (src) return src;
  const canvas = document.createElement("canvas");
  canvas.width = 72;
  canvas.height = 52;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (!g) return undefined;
  function draw() {
    const ink = "#22192f",
      paper = "#fff3ce",
      red = "#f5523d",
      clay = "#ab3042",
      gold = "#ffc247";
    function box(x: number, y: number, w: number, h: number, c: string) {
      if (g) {
        g.fillStyle = c;
        g.fillRect(Math.round(x), Math.round(y), w, h);
      }
    }
    function ellipse(x: number, y: number, w: number, h: number, c: string) {
      for (let j = -h; j <= h; j++) {
        const a = Math.round(Math.sqrt(1 - (j / (h + 0.24)) ** 2) * w);
        box(x - a, y + j, 2 * a + 1, 1, c);
      }
    }
    if (game === "frog") {
      ellipse(36, 44, 21, 4, "#162039");
      ellipse(36, 42, 20, 4, "#4d9171");
      ellipse(36, 41, 18, 3, "#9bc657");
      for (const x of [27, 45]) {
        ellipse(x, 38, 6, 4, ink);
        ellipse(x, 38, 5, 3, "#559260");
        ellipse(x, 24, 6, 7, ink);
        ellipse(x, 24, 5, 6, "#9edd58");
      }
      ellipse(36, 31, 15, 9, ink);
      ellipse(36, 31, 14, 8, "#97d653");
      ellipse(36, 35, 11, 5, paper);
      for (const x of [27, 45]) {
        ellipse(x, 24, 2, 3, ink);
        box(x - 1, 22, 2, 2, paper);
        box(x - 2, 30, 4, 2, "#ff9075");
        box(x - 2, 39, 4, 3, "#65b450");
      }
      box(33, 31, 7, 1, ink);
      box(32, 30, 1, 1, ink);
      box(40, 30, 1, 1, ink);
      box(25, 34, 22, 3, clay);
      box(24, 33, 24, 2, red);
      box(45, 36, 6, 4, red);
      return;
    }
    ellipse(36, 45, 29, 5, "#251a37aa");
    if (game === "pool") {
      for (let i = 0; i < 47; i++) {
        box(6 + i, 36 - i * 0.68, 6, 6, ink);
        box(7 + i, 37 - i * 0.68, 4, 3, i < 15 ? clay : gold);
        box(7 + i, 37 - i * 0.68, 3, 1, paper);
      }
      for (const [x, y, r, d, m, l] of [
        [52, 30, 13, clay, red, "#ff8561"],
        [19, 34, 11, "#bc642e", gold, "#ffdf63"],
        [35, 26, 17, "#141327", "#302943", "#554769"],
      ] as const) {
        ellipse(x, y, r + 1, r + 1, ink);
        ellipse(x, y, r, r, d);
        ellipse(x - 1, y - 2, r - 1, r - 2, m);
        ellipse(x - 2, y - 4, r - 3, r - 4, l);
        if (r === 17) {
          ellipse(38, 26, 10, 10, paper);
          for (const z of [22, 29]) {
            ellipse(38, z, 4, 4, ink);
            ellipse(38, z, 2, 1, paper);
          }
        }
        box(x - r * 0.56, y - r * 0.63, 5, 2, "#ffecd5");
        box(x - r * 0.65, y - r * 0.5, 2, 3, paper);
      }
    } else if (game === "blackjack") {
      for (const [x, y, angle, color] of [
        [24, 24, -0.31, ink],
        [42, 23, 0.21, red],
      ] as const) {
        for (let j = -17; j <= 17; j++)
          for (let i = -12; i <= 12; i++) {
            const a = x + Math.cos(angle) * i - Math.sin(angle) * j,
              b = y + Math.sin(angle) * i + Math.cos(angle) * j;
            const heart =
              (Math.abs(i) - 3) ** 2 + (j + 2) ** 2 <= 13 ||
              (Math.abs(i) + j <= 7 && j >= 0);
            const suit =
              color === red
                ? heart
                : (Math.abs(i) - 3) ** 2 + (j - 2) ** 2 <= 14 ||
                  (Math.abs(i) - j <= 7 && j <= 0) ||
                  (Math.abs(i) <= 2 && j > 2 && j < 8);
            box(
              a,
              b,
              2,
              2,
              Math.abs(j) === 17 || Math.abs(i) === 12
                ? ink
                : suit
                  ? color
                  : j > 13
                    ? "#e0b896"
                    : paper,
            );
          }
        box(x - 9 - -14 * angle, y - 13, 4, 5, color);
      }
      for (const y of [43, 39, 35]) {
        ellipse(55, y, 12, 5, ink);
        ellipse(55, y, 11, 4, clay);
        ellipse(55, y - 2, 11, 4, red);
        ellipse(55, y - 2, 7, 3, paper);
        ellipse(55, y - 2, 5, 2, clay);
        for (const a of [46, 54, 62]) box(a, y, 2, 3, paper);
      }
    } else {
      for (const [x, y, r, base, mid, high] of [
        [47, 23, 16, "#275189", "#15b6c5", "#88f8d5"],
        [24, 36, 20, clay, red, "#ff9151"],
      ] as const) {
        ellipse(x, y, r + 1, 9, ink);
        ellipse(x, y, r, 8, base);
        ellipse(x, y - 3, r, 8, ink);
        ellipse(x, y - 3, r - 1, 7, high);
        ellipse(x, y - 4, r - 2, 6, mid);
        ellipse(x, y - 4, r - 5, 5, base);
        box(x - 8, y - 17, 17, 13, ink);
        box(x - 7, y - 17, 15, 14, base);
        box(x - 6, y - 17, 11, 14, mid);
        ellipse(x, y - 17, 8, 4, ink);
        ellipse(x, y - 17, 7, 3, high);
        box(x - 5, y - 13, 2, 9, high);
        box(x - 4, y - 19, 6, 1, paper);
      }
      ellipse(51, 42, 11, 6, ink);
      ellipse(51, 40, 10, 4, "#504862");
      ellipse(51, 40, 7, 3, ink);
      box(45, 37, 5, 1, paper);
    }
  }
  draw();
  const url = canvas.toDataURL();
  sprites.set(game, url);
  return url;
}

export function Token({ game }: { game: Sprite }) {
  return (
    <img
      className={`token ${game}`}
      src={sprite(game)}
      alt=""
      draggable={false}
    />
  );
}
