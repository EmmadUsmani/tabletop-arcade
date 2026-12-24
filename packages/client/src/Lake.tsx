import { useEffect, useRef } from "react";
import { Token } from "./Tokens";

export function splash(x: number, y: number, strength = 1) {
  window.dispatchEvent(
    new CustomEvent("splash", { detail: { x, y, strength } }),
  );
}

export function Lake({ play }: { play: boolean }) {
  const view = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = view.current;
    if (!canvas) return;
    const c = canvas.getContext("2d");
    if (!c) return;
    // A fixed cel for the landscape, with a separate low-rate water pass.
    const bg = document.createElement("canvas");
    bg.width = 480;
    bg.height = 300;
    const context = bg.getContext("2d");
    if (!context) return;
    const g = context;
    let seed = 938;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const rect = (
      x: number,
      y: number,
      w: number,
      h: number,
      color: string,
      ctx = g,
    ) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };
    function oval(
      x: number,
      y: number,
      w: number,
      h: number,
      color: string,
      ctx = g,
    ) {
      for (let i = -h; i <= h; i++) {
        const a = Math.round(w * Math.sqrt(1 - (i / (h + 0.3)) ** 2));
        rect(x - a, y + i, a * 2 + 1, 1, color, ctx);
      }
    }
    function glow(x: number, y: number, r: number, color: string, ctx = g) {
      const light = ctx.createRadialGradient(x, y, 0, x, y, r);
      light.addColorStop(0, color);
      light.addColorStop(1, `${color.slice(0, 7)}00`);
      ctx.fillStyle = light;
      ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    const shore = play ? 92 : 156;
    const sky = g.createLinearGradient(0, 0, 0, shore);
    for (const [i, col] of [
      "#473b77",
      "#9e608e",
      "#ef8284",
      "#ffb16d",
      "#ffe494",
    ].entries())
      sky.addColorStop(i / 4, col);
    g.fillStyle = sky;
    g.fillRect(0, 0, 480, shore);
    for (let i = 0; i < 60; i++) {
      const x = rand() * 480,
        y = rand() * shore * 0.6;
      rect(x, y, 1, 1, "#ffeac5aa");
    }
    for (let i = 0; i < 32; i++) {
      const x = rand() * 540 - 40,
        y = rand() * shore * 0.8;
      for (let j = 0; j < 8; j++) {
        const a = x + rand() * 40,
          b = y + rand() * 5;
        rect(a, b, rand() * 32, 1 + rand() * 2, "#ffb59b48");
        rect(a, b + 3, rand() * 17, 1, "#ffe29f55");
      }
    }
    const sun = play ? 313 : 345,
      sy = shore - (play ? 41 : 58);
    glow(sun, sy, 90, "#ffbc54ee");
    oval(sun, sy, play ? 19 : 28, play ? 19 : 28, "#fff3b0");
    for (let j = 0; j < 8; j++)
      rect(
        sun - 40 + rand() * 48,
        sy + 5 + rand() * 22,
        rand() * 60,
        1,
        "#ffca87",
      );
    const ink = "#201d3b";
    function tree(x: number, y: number, h: number, color: string) {
      rect(x - 1, y - h, 2, h, color);
      for (let j = 2; j < h * 0.92; j++) {
        const w = Math.floor(
          (j % Math.ceil(h / 4)) * 0.33 + j * 0.11 + rand() * 1.8,
        );
        rect(x - w, y - h + j, w * 2, 1, color);
      }
    }
    for (const [k, col] of [
      "#be647d",
      "#844875",
      "#513765",
      "#332952",
    ].entries()) {
      let noise = 0;
      for (let x = 0; x < 480; x++) {
        noise = noise * 0.95 + rand() * 2 - 1;
        const y =
          shore -
          (4 - k) * shore * 0.07 +
          noise +
          Math.sin(x * 0.032 + k * 5) * 10 +
          Math.sin(x * 0.084 + k) * 3 -
          Math.abs(x - 240) * 0.065;
        rect(x, y, 1, shore - y + 1, col);
        if (k > 1 && rand() < 0.23) tree(x, y + 2, 4 + rand() * 10, col);
      }
    }
    function house(x: number, y: number, w: number, n: number) {
      rect(x - 1, y - n * 10 - 10, 2, 13, ink);
      for (let j = 0; j < n; j++) {
        const r = Math.round(w - j * 2);
        rect(x - r, y - j * 10 - 9, 2 * r, 11, "#482743");
        for (let t = -r + 2; t < r - 1; t += 4) {
          rect(
            x + t,
            y - j * 10 - 6,
            3,
            5,
            rand() < 0.28 ? "#bd5055" : "#ffac59",
          );
          rect(x + t, y - j * 10 - 5, 2, 3, "#ffdf89");
        }
        for (let t = -r - 6; t <= r + 6; t++) {
          const a = Math.abs(t) / r;
          const top =
            y - j * 10 - 14 + Math.min(a * 5, 5) - Math.max(0, a - 1) * 6;
          rect(x + t, top, 1, 6, ink);
          rect(x + t, top, 1, 1, "#9b4862");
        }
        rect(x - r - 4, y - j * 10 - 8, r * 2 + 8, 1, "#291e3c");
      }
    }
    for (let i = 0; i < 28; i++) {
      const x = rand() * 480;
      if (x < 175 || x > 353) house(x, shore - 1, 6 + rand() * 9, 1);
    }
    house(82, shore - 4, 15, play ? 3 : 5);
    house(401, shore - 2, 12, 3);
    for (let i = 0; i < 36; i++) {
      const x = rand() * 67;
      tree(i % 2 ? x : 480 - x, shore, 10 + rand() * 45, ink);
    }
    rect(0, shore - 2, 480, 3, ink);
    const water = g.createLinearGradient(0, shore, 0, 300);
    water.addColorStop(0, "#cb6882");
    water.addColorStop(0.28, "#674978");
    water.addColorStop(0.68, "#323562");
    water.addColorStop(1, "#15213e");
    g.fillStyle = water;
    g.fillRect(0, shore, 480, 300 - shore);
    g.globalAlpha = 0.43;
    for (let i = 1; i < shore; i++)
      g.drawImage(
        bg,
        0,
        shore - i,
        480,
        1,
        Math.round(rand() * 6 - 3),
        shore + i,
        480,
        1,
      );
    g.globalAlpha = 1;
    for (let i = 0; i < 1550; i++) {
      const y = shore + rand() * (300 - shore),
        x = rand() * 500 - 10;
      rect(
        x,
        y,
        rand() * 14,
        1,
        Math.abs(x - sun) < rand() * 27
          ? "#ffcc7999"
          : rand() < 0.5
            ? "#ef88af30"
            : "#241f4c44",
      );
    }
    for (const side of [0, 1]) {
      g.save();
      if (side) {
        g.translate(480, 0);
        g.scale(-1, 1);
      }
      // Near bank, stepping stones, reeds and trailing cherry branches.
      for (let i = 0; i < 52; i++) {
        const x = rand() * 165,
          y = 300 - rand() * (65 - x * 0.38);
        oval(x, y, 14, 5, ink);
        oval(x, y - 3, 11, 2, "#46335a");
        for (let j = 0; j < 5; j++) rect(x + j, y - 5 - rand() * 7, 1, 10, ink);
      }
      for (let i = 0; i < 124; i++) {
        const y = 43 - i * 0.31 + 7 * Math.sin(i / 28);
        rect(i, y, 1, Math.max(1, 13 - i * 0.12), ink);
        if (i % 13 === 0) rect(i, y - 18, 2, 22, ink);
      }
      for (let i = 0; i < 310; i++) {
        const x = rand() * 150,
          y = rand() * (48 - x * 0.32);
        oval(
          x,
          y,
          5 + Math.floor(rand() * 7),
          3 + Math.floor(rand() * 4),
          ["#381e42", "#612647", "#9b3957", "#d14a5b"][
            Math.floor(rand() * 4)
          ] ?? ink,
        );
        for (let j = 0; j < 7; j++)
          rect(
            x + rand() * 14 - 7,
            y + rand() * 10 - 5,
            2,
            1,
            rand() < 0.4 ? "#ff8570" : "#561f43",
          );
      }
      for (const [x, y, r] of [
        [26, 69, 10],
        [60, 46, 6],
        [104, 28, 4],
      ] as const) {
        rect(x, 0, 1, y + 2 * r, ink);
        rect(x - r * 0.6, y - r * 1.4, r * 1.2, r * 2.8, ink);
        oval(x, y, r, r + 2, "#a92f45");
        oval(x, y, r - 2, r + 1, "#ff6a34");
        oval(x, y, r - 4, r, "#ffbe4b");
        for (let j = -r; j <= r; j += 4)
          rect(x - r, y + j, r * 2, 1, "#ba373e88");
        rect(x - 1, y + r + 5, 3, 6, "#c33e4c");
        glow(x, y, 3 * r, "#ff842788");
      }
      g.restore();
    }
    const waves: { x: number; y: number; strength: number; at: number }[] = [];
    function hit(e: Event) {
      if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
        canvas?.parentElement
          ?.querySelector(".frog")
          ?.animate(
            [
              { translate: "0 0" },
              { translate: "0 -18px" },
              { translate: "0 0" },
            ],
            { duration: 370, easing: "steps(8)" },
          );
      waves.push({ ...(e as CustomEvent).detail, at: performance.now() });
      if (waves.length > 10) waves.shift();
    }
    window.addEventListener("splash", hit);
    function paint() {
      if (!c) return;
      const t = performance.now() / 1000;
      c.drawImage(bg, 0, 0);
      for (let i = 0; i < 85; i++) {
        const x = (i * 137) % 480,
          y = shore + ((i * 71) % 117);
        rect(x + Math.sin(t + i) * 4, y, 2 + (i % 8), 1, "#ffdc9d6b", c);
      }
      for (let i = 0; i < 44; i++) {
        const x = ((i * 83) % 480) + 6 * Math.sin(i + t * 0.4),
          y = 80 + ((i * 47) % 219) + 5 * Math.cos(i + t * 0.7);
        if (Math.sin(i * 2 + t) > 0) {
          glow(x, y, 5, "#ffe28e77", c);
          rect(x, y, 1, 1, "#fff6a9", c);
        }
      }
      for (const wave of waves) {
        const k =
          (performance.now() - wave.at) / (wave.strength > 2 ? 1750 : 1100);
        if (wave.strength > 2 && k < 1) {
          for (const cx of [117, 363]) {
            for (let j = 0; j < 48; j++) {
              const r = (j % 2 ? 39 : 29) * (1 - (1 - k) ** 3),
                a = (j * Math.PI) / 24;
              const x = cx + Math.cos(a) * r,
                y = 49 + Math.sin(a) * r + k * k * 20;
              c.globalAlpha = Math.min(1, 2 - 2 * k);
              rect(x, y, 2, 2, j % 2 ? "#fff3b2" : "#ff9375", c);
              rect(x * 0.9 + cx * 0.1, y * 0.9 + 5, 1, 1, "#fff7cd", c);
            }
            c.globalAlpha = 1;
          }
        }
        if (k > 1) continue;
        const x = wave.x * 480,
          y = wave.y * 300;
        c.globalAlpha = (1 - k) * 0.85;
        for (const side of [-1, 1]) {
          const a = x + side * k * 490;
          glow(a, y, 70 * wave.strength, "#ffad4dbb", c);
          for (let j = 0; j < 32; j++)
            rect(a - side * j * 2, y + Math.sin(j) * j * 2, 5, 1, "#ffe998", c);
        }
        c.globalAlpha = 1;
      }
    }
    paint();
    const timer = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : setInterval(paint, 80);
    return () => {
      clearInterval(timer);
      window.removeEventListener("splash", hit);
    };
  }, [play]);
  return (
    <>
      <Token game="frog" />
      {play && <Sparks />}
      <canvas className="lake" width="480" height="300" ref={view} />
    </>
  );
}

// Render between the 3D surface and the labels so the score stays legible.
export function Sparks() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const g = ref.current?.getContext("2d");
    if (!g || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let active: { x: number; y: number; strength: number; at: number }[] = [];
    let frame = 0;
    function draw(now: number) {
      if (!g) return;
      g.clearRect(0, 0, 480, 300);
      active = active.filter((e) => now - e.at < (e.strength > 2 ? 1140 : 650));
      for (const { x, y, strength, at } of active) {
        const t = Math.max(0, (now - at) / (strength > 2 ? 1140 : 650));
        for (let i = 0; i < strength * 22; i++) {
          const a = i * 2.4,
            r = (1 - (1 - t) ** 3) * (14 + (i % 7) * 4) * strength;
          const px = Math.round(480 * x + Math.cos(a) * r),
            py = Math.round(
              300 * y +
                Math.sin(a) * r * 0.53 -
                52 * t * (1 - t) * strength +
                12 * t * t,
            );
          g.fillStyle = ["#fff8ce", "#ffc754", "#ff8356"][i % 3] ?? "#fff8ce";
          g.globalAlpha = Math.min(1, 2 - 2 * t);
          g.fillRect(px, py, 2, 1);
          if (i % 4 === 0) {
            g.fillRect(px - 1, py, 3, 1);
            g.fillRect(px, py - 1, 1, 3);
          }
        }
      }
      g.globalAlpha = 1;
      frame = active.length ? requestAnimationFrame(draw) : 0;
    }
    function hit(e: Event) {
      active.push({ ...(e as CustomEvent).detail, at: performance.now() });
      if (!frame) frame = requestAnimationFrame(draw);
    }
    window.addEventListener("splash", hit);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("splash", hit);
    };
  }, []);
  return <canvas className="lake sparks" ref={ref} width="480" height="300" />;
}
