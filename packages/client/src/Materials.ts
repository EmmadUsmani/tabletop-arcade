import { poolTable } from "@tabletop-arcade/shared";
import { useEffect, useState } from "react";
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export function finishSurface(ink: CanvasRenderingContext2D, grain: number) {
  const { width, height } = ink.canvas;
  ink.resetTransform();
  const beam = ink.createLinearGradient(0, 0, width, height * 0.55);
  for (const [p, a] of [
    [0, 0],
    [0.26, 0],
    [0.32, 0.12],
    [0.42, 0.12],
    [0.46, 0],
    [0.48, 0],
    [0.51, 0.13],
    [0.63, 0.13],
    [0.68, 0],
    [1, 0],
  ] as const)
    beam.addColorStop(p, `rgba(255,185,92,${a})`);
  ink.fillStyle = beam;
  ink.fillRect(0, 0, width, height);
  const pixels = ink.getImageData(0, 0, width, height);
  const data = pixels.data;
  let noise = 173;
  for (let i = 0; i < data.length; i += 4) {
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    const d = (noise / 4294967296 - 0.5) * grain;
    for (let j = i; j < i + 3; j++) data[j] = (data[j] ?? 0) + d;
  }
  ink.putImageData(pixels, 0, 0);
  const map = new CanvasTexture(ink.canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}
function surface(wood: boolean) {
  const c = document.createElement("canvas");
  c.width = wood ? 512 : 2048;
  c.height = wood ? 512 : 1024;
  const ink = c.getContext("2d", { willReadFrequently: true });
  if (!ink) throw Error("Texture canvas unavailable");
  const { width: w, height: h } = c;
  const dye = ink.createRadialGradient(
    w * 0.54,
    h * 0.53,
    0,
    w * 0.5,
    h * 0.5,
    w * 0.6,
  );
  dye.addColorStop(0, wood ? "#914531" : "#197e79");
  dye.addColorStop(1, wood ? "#532333" : "#083941");
  ink.fillStyle = dye;
  ink.fillRect(0, 0, w, h);
  if (wood) {
    for (let j = 0; j < h; j++) {
      ink.strokeStyle = j % 3 ? "#43171c40" : "#ffa75c40";
      ink.beginPath();
      for (let x = 0; x <= w; x += 8)
        ink.lineTo(
          x,
          j +
            Math.sin(x * 0.045 + j * 0.06) * 1.7 +
            Math.sin(x * 0.012 + j * 0.1) * 7,
        );
      ink.stroke();
    }
  } else {
    for (let i = 0; i < 48; i++) {
      ink.strokeStyle = `rgba(0,14,35,${0.58 * (1 - i / 48) ** 4})`;
      ink.strokeRect(i + 0.5, i + 0.5, w - 2 * i - 1, h - 2 * i - 1);
    }
  }
  const map = finishSurface(ink, wood ? 13 : 40);
  map.wrapS = map.wrapT = RepeatWrapping;
  if (!wood) map.repeat.set(1 / poolTable.length, 1 / poolTable.width);
  return map;
}
export function useSurface(wood = false) {
  const [map] = useState(() => surface(wood));
  useEffect(() => () => map.dispose(), [map]);
  return map;
}
export function contact() {
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const ink = c.getContext("2d");
  if (!ink) return;
  const g = ink.createRadialGradient(48, 48, 2, 48, 48, 48);
  g.addColorStop(0, "#070314ee");
  g.addColorStop(0.45, "#06011bbb");
  g.addColorStop(0.75, "#10052b38");
  g.addColorStop(1, "#10052b00");
  ink.fillStyle = g;
  ink.fillRect(0, 0, 96, 96);
  return new CanvasTexture(c);
}
