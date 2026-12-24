import { useLayoutEffect, useRef } from "react";

// Paint at one logical resolution. Only the water, birds and passing poles
// move. Never resample a moving texture in camera space.
export function Coast({ home = false }: { home?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const layer = document.createElement("canvas");
    layer.width = 480;
    layer.height = 300;
    const base = layer.getContext("2d", { willReadFrequently: true });
    if (!base) return;
    let ink = base;
    let seed = 97;
    function rng() {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    }
    function box(x: number, y: number, w: number, h: number, c: string) {
      ink.fillStyle = c;
      ink.fillRect(Math.floor(x), Math.floor(y), Math.ceil(w), Math.ceil(h));
    }
    function oval(x: number, y: number, a: number, b: number, c: string) {
      for (let i = -b; i <= b; i++) {
        const r = Math.round(a * Math.sqrt(1 - (i / b) ** 2));
        box(x - r, y + i, r * 2 + 1, 1, c);
      }
    }
    const dark = "#18192e",
      brass = "#ffb65f",
      gold = "#ffe292",
      cream = "#fff2ba";
    const sea = home ? 119 : 75;
    const sunX = home ? 354 : 308;
    const sunY = sea - (home ? 28 : 16);
    const grad = ink.createLinearGradient(0, 0, 0, sea);
    for (const [i, c] of [
      "#75507b",
      "#d86472",
      "#fe865e",
      "#ffb763",
      "#ffde88",
    ].entries())
      grad.addColorStop(i / 4, c);
    ink.fillStyle = grad;
    ink.fillRect(0, 0, 480, sea);
    for (let i = 0; i < 45; i++) {
      const x = rng() * 510 - 30,
        y = 8 + rng() * (sea - 12),
        s = 2 + rng() * 7;
      const shade = y < sea * 0.45 ? "#ad5573" : "#ee7962";
      for (let j = 0; j < 5; j++) {
        const a = Math.round(s * (0.5 + rng()));
        oval(x + j * s, y, a, Math.ceil(a * 0.55), shade);
      }
      box(x - s * 2, y, s * 9, s, shade);
      box(x - s * 2, y + s, s * 9, 2, "#ffc377");
      box(x + s, y + s + 4, s * 5, 1, "#ffca7c");
    }
    const glow = ink.createRadialGradient(sunX, sunY, 16, sunX, sunY, 80);
    glow.addColorStop(0, "#fff69ec9");
    glow.addColorStop(1, "#ff962200");
    ink.fillStyle = glow;
    ink.fillRect(0, 0, 480, sea);
    oval(sunX, sunY, home ? 24 : 16, home ? 24 : 16, "#fffac6");
    for (let i = 0; i < 4; i++)
      box(sunX - 32 + i * 10, sunY + 7 + i * 4, 43, 1, "#ffd679");
    for (let i = 0; i < 3; i++) {
      let noise = 0;
      for (let x = 0; x < 480; x++) {
        noise = noise * 0.86 + rng() * 2 - 1;
        const h = Math.round(
          (12 +
            8 * Math.sin(x * 0.055 + i * 3) +
            6 * Math.cos(x * 0.019 - i) +
            noise +
            3 * Math.sin(x * 0.17)) *
            (0.4 + Math.abs(x - sunX) / 240) -
            i * 3,
        );
        if (h > 0)
          box(x, sea - h, 1, h, ["#db7770", "#975571", "#544267"][i] ?? dark);
      }
    }
    for (let y = sea; y < sea + 58; y++) {
      box(
        0,
        y,
        480,
        1,
        y < sea + 9
          ? "#ee906d"
          : y < sea + 20
            ? "#bb6772"
            : y < sea + 32
              ? "#795576"
              : "#46436a",
      );
      for (let j = 0; j < 33; j++)
        box(
          rng() * 480,
          y,
          1 + rng() * 12,
          1,
          rng() < 0.55 ? "#ffc58660" : "#522e5c55",
        );
      for (let j = 0; j < 5; j++)
        box(
          sunX + (rng() - 0.5) * (y - sea + 34),
          y,
          rng() * 13,
          1,
          rng() < 0.45 ? cream : brass,
        );
    }
    // Fishing village and lattice bridge
    for (let x = 0; x < 173; x += 5) {
      const h = 2 + Math.floor(rng() * 11);
      box(x, sea - h, 6, h, "#423450");
      box(x + 1, sea - h - 1, 4, 2, "#423450");
      if (rng() < 0.7) box(x + 2, sea - h + 2, 2, 1, gold);
    }
    for (const x of [55, 130]) {
      box(x, sea - 42, 4, 50, "#44314b");
      box(x + 1, sea - 44, 2, 3, dark);
      for (let j = -38; j < 38; j++) {
        const y = sea - 39 + Math.round(24 * (1 - (1 - Math.abs(j) / 38) ** 2));
        box(x + j, y, 2, 1, "#51344e");
        if (j % 6 === 0) box(x + j, y, 1, sea - 12 - y, "#71405a");
      }
    }
    box(0, sea - 13, 170, 3, "#43314d");
    for (let i = 0; i < 40; i++) box(i * 4, sea - 14, 2, 1, brass);
    // Lighthouse on a promontory
    const lx = home ? 405 : 390;
    for (let j = -22; j < 90; j++) {
      const h = Math.floor(
        Math.min(18, (j + 23) * 0.48) + rng() * 3 + 2 * Math.sin(j * 0.2),
      );
      box(lx + j, sea + 6 - h, 1, h, "#453350");
    }
    box(lx - 3, sea - 29, 7, 22, "#874255");
    box(lx - 3, sea - 29, 4, 22, "#ffd387");
    box(lx - 4, sea - 24, 9, 4, "#b64845");
    box(lx - 5, sea - 31, 11, 3, dark);
    box(lx - 3, sea - 36, 7, 5, dark);
    box(lx - 2, sea - 35, 5, 4, cream);
    for (let i = 0; i < 5; i++) box(lx - i, sea - 41 + i, 2 * i + 1, 1, dark);
    const sill = sea + (home ? 43 : 31);
    function car(blink: boolean, time: number) {
      // Lacquered carriage and window gaskets
      box(0, 0, 480, 9, dark);
      box(0, 6, 480, 1, brass);
      for (const x of [0, home ? 84 : 98, home ? 438 : 423, 475]) {
        box(x - 5, 0, 11, sill, dark);
        box(x - 2, 0, 5, sill, "#743947");
        box(x - 1, 0, 1, sill, brass);
        for (let j = 0; j < 6; j++)
          for (const y of [9 + j, sill - j])
            box(x - 11 + j, y, 23 - 2 * j, 1, dark);
      }
      box(0, sill, 480, 300, "#291e37");
      for (let j = 0; j < 9; j++) {
        box(0, sill + j * 8, 480, 6, j < 3 ? "#693443" : "#42273c");
        box(0, sill + j * 8, 480, 1, j < 2 ? "#bb6044" : "#82404a");
      }
      box(0, sill, 480, 2, brass);
      box(0, sill + 4, 480, 2, dark);
      for (const side of [0, 1]) {
        for (let j = 0; j < 9; j++) {
          const x = side ? 393 + j * 12 : 75 - j * 12;
          const y = sill + 14 + Math.floor(16 * Math.exp(-j));
          box(x, y, 13, 110, dark);
          box(x + 1, y + 1, 11, 96, "#234152");
          box(x + 2, y + 1, 9, 70, "#295966");
          box(x + 2, y + 1, 9, 2, "#ea9264");
          box(x + 3, y + 4, 2, 58, "#38717a");
          box(x + 9, y + 4, 2, 65, "#20334b");
        }
      }
      // Stationmaster, ears and cap
      ink.save();
      ink.translate(home ? 38 : 30, home ? sill + 2 : sill - 14);
      if (home) ink.scale(1.45, 1.45);
      const fur = "#e58041",
        lit = "#ffb752";
      oval(0, 10, 16, 18, dark);
      oval(0, 10, 14, 16, "#245066");
      box(-2, 4, 5, 19, cream);
      box(-1, 5, 3, 9, "#d24840");
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 14; j++) {
          box(12 * sign - j / 2, -26 + j, j + 1, 1, dark);
          if (j > 2) box(12 * sign - j / 2 + 2, -26 + j, j - 3, 1, "#f58b62");
        }
      }
      oval(0, -7, 17, 13, dark);
      oval(0, -7, 15, 11, fur);
      oval(3, -8, 12, 10, lit);
      for (const sign of [-1, 1]) {
        oval(sign * 5, -3, 7, 5, cream);
        box(sign * 7, -10, 2, blink ? 1 : 4, dark);
        box(sign * 12 - 2, -6, 5, 1, "#b85439");
        box(sign * 12 - 2, -9, 5, 1, "#b85439");
        box(sign * 17 - 3, -3, 7, 1, dark);
        const wave = home && sign > 0 && time % 6800 < 1600;
        const pawX = wave
          ? 20 + Math.round(Math.sin(time / 130) * 2)
          : sign * 12;
        const pawY = wave ? 6 : 18;
        if (wave) {
          oval(15, 12, 7, 6, dark);
          oval(15, 12, 5, 5, "#245066");
        }
        oval(pawX, pawY, 6, 4, dark);
        oval(pawX, pawY - 1, 5, 3, cream);
        if (wave) oval(pawX, pawY, 2, 1, "#ed8453");
      }
      box(-1, -5, 4, 2, dark);
      box(0, -3, 2, 2, dark);
      box(-2, -1, 2, 1, dark);
      box(2, -1, 2, 1, dark);
      oval(0, -21, 13, 5, dark);
      oval(0, -22, 11, 3, "#30576b");
      box(-11, -20, 23, 6, dark);
      box(-10, -19, 22, 2, brass);
      box(-8, -15, 23, 2, dark);
      oval(1, -20, 3, 3, gold);
      ink.restore();
    }
    const landscape = base.getImageData(0, 0, 480, 300);
    function frame(t: number) {
      ink = ctx as CanvasRenderingContext2D;
      ink.putImageData(landscape, 0, 0);
      for (let i = 0; i < 26; i++)
        box(
          sunX + Math.sin(i * 74) * 24,
          sea + 2 + ((i * 17) % 29),
          2 + 2 * Math.sin(t * 0.003 + i),
          1,
          "#fffce0",
        );
      for (let i = 0; i < 4; i++) {
        const x = 480 - ((t / 95 + i * 13 + 102) % 510),
          y = sea - 45 + Math.sin(i * 4) * 6;
        box(x, y, 2, 1, dark);
        for (const side of [-1, 1])
          box(
            x + side * 2,
            y + (Math.sin(t / 320 + i) > 0 ? -1 : 1),
            2,
            1,
            dark,
          );
      }
      const pole = 500 - ((t / 11 + 590) % 1250);
      box(pole, 0, 4, sill, "#372643");
      box(pole - 5, 21, 15, 3, "#372643");
      car(t % 4300 < 150, t);
    }
    frame(300);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => frame(performance.now()), 80);
    return () => clearInterval(timer);
  }, [home]);
  return <canvas className="coast" width="480" height="300" ref={ref} />;
}
