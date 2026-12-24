import { poolTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import { BackSide, CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";
import { grain, stamp } from "./clubPrint";

function seafront() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 768;
  const c = canvas.getContext("2d");
  if (!c) return;
  const sky = c.createLinearGradient(0, 90, 0, 483);
  sky.addColorStop(0, "#339eff");
  sky.addColorStop(1, "#ffefd1");
  c.fillStyle = sky;
  c.fillRect(0, 0, 2048, 768);
  function circle(x: number, y: number, r: number) {
    if (!c) return;
    c.beginPath();
    c.arc(x, y, r, 0, 2 * Math.PI);
    c.fill();
  }
  function cloud(x: number, y: number, s: number) {
    if (!c) return;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = "#ffffffbd";
    c.beginPath();
    c.roundRect(-155, 0, 310, 32, 16);
    for (const [dx, r] of [
      [-78, 46],
      [-10, 73],
      [65, 40],
    ] as const) {
      c.moveTo(dx + r, 10);
      c.arc(dx, 10, r, Math.PI, 2 * Math.PI);
    }
    c.fill();
    c.restore();
  }
  cloud(262, 305, 1.2);
  cloud(985, 335, 0.55);
  cloud(1572, 268, 1);
  cloud(1870, 382, 0.8);
  cloud(632, 398, 0.6);
  stamp(c, 1250, 367, 54, "#ffca35", "#233f70");
  c.fillStyle = "#90cdd7";
  for (const [x, r] of [
    [400, 96],
    [466, 132],
    [520, 100],
    [617, 63],
    [1510, 98],
    [1552, 125],
    [1688, 65],
  ] as const)
    circle(x, 512, r);
  c.fillStyle = "#47c4da";
  c.fillRect(0, 465, 2048, 300);
  for (let i = 0; i < 95; i++) {
    c.fillStyle = i % 2 ? "#a4ede6" : "#71ddd9";
    c.fillRect((i * 151) % 2048, 468 + ((i * 29) % 103), 8 + (i % 7) * 9, 3);
  }
  for (const [x, y, s] of [
    [730, 500, 1],
    [1400, 501, 0.68],
    [170, 503, 0.86],
  ] as const) {
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.fillStyle = "#22519c";
    c.beginPath();
    c.moveTo(-42, -10);
    c.lineTo(41, -10);
    c.lineTo(26, 3);
    c.lineTo(-27, 3);
    c.fill();
    c.fillStyle = "#fffef2";
    c.beginPath();
    c.moveTo(-35, -15);
    c.lineTo(5, -91);
    c.lineTo(5, -15);
    c.fill();
    c.fillStyle = "#ff6648";
    c.beginPath();
    c.moveTo(10, -72);
    c.lineTo(37, -15);
    c.lineTo(10, -15);
    c.fill();
    c.restore();
  }
  for (const x of [325, 1730]) {
    c.save();
    c.translate(x, 532);
    c.scale(x < 800 ? 1 : -1, 1);
    c.fillStyle = "#a06653";
    c.beginPath();
    c.moveTo(-18, 0);
    c.quadraticCurveTo(15, -140, 82, -220);
    c.quadraticCurveTo(38, -120, 19, 0);
    c.fill();
    c.translate(77, -212);
    for (let i = 0; i < 7; i++) {
      c.save();
      c.rotate(-1.1 + i * 0.79);
      c.fillStyle = i % 2 ? "#0c998a" : "#047781";
      c.beginPath();
      c.moveTo(0, 0);
      c.quadraticCurveTo(98, -89, 167, 10);
      c.quadraticCurveTo(108, -18, 0, 0);
      c.fill();
      c.restore();
    }
    c.restore();
  }
  c.fillStyle = "#fff0c3";
  c.fillRect(0, 535, 2048, 240);
  c.fillStyle = "#fffdf0";
  c.fillRect(0, 506, 2048, 9);
  for (let i = 0; i < 16; i++) c.fillRect(38 + i * 128, 501, 10, 43);
  c.strokeStyle = "#365889";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(0, 190);
  c.quadraticCurveTo(1024, 345, 2048, 190);
  c.stroke();
  for (let i = 0; i < 32; i++) {
    const x = 32 + 64 * i,
      y = 190 + 310 * (x / 2048) * (1 - x / 2048);
    c.fillStyle =
      ["#ff6647", "#ffcc39", "#fffdf0", "#2254de"][i % 4] ?? "white";
    c.beginPath();
    c.moveTo(x - 22, y);
    c.lineTo(x + 22, y);
    c.lineTo(x + 10, y + 42);
    c.fill();
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.wrapS = RepeatWrapping;
  map.repeat.x = 3;
  map.offset.x = -0.25;
  return map;
}

export function Promenade() {
  const map = useMemo(seafront, []);
  useEffect(() => () => map?.dispose(), [map]);
  return (
    <mesh position={[poolTable.length / 2, 0.8, -poolTable.width / 2]}>
      <cylinderGeometry args={[6, 6, 4, 96, 1, true]} />
      <meshBasicMaterial side={BackSide} map={map} fog={false} />
    </mesh>
  );
}

export function billiardCloth() {
  const canvas = document.createElement("canvas");
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext("2d");
  if (!c) return;
  const base = c.createRadialGradient(760, 620, 60, 1024, 512, 1220);
  base.addColorStop(0, "#22c7ba");
  base.addColorStop(1, "#058598");
  c.fillStyle = base;
  c.fillRect(0, 0, 2048, 1024);
  c.shadowBlur = 42;
  c.shadowColor = "#003266";
  c.lineWidth = 60;
  c.strokeRect(-30, -30, 2108, 1084);
  c.shadowBlur = 0;
  c.globalAlpha = 0.19;
  stamp(c, 1024, 512, 128, "#adf9e4", "#00877c");
  c.globalAlpha = 1;
  grain(c, 18);
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 8;
  map.repeat.set(1 / poolTable.length, 1 / poolTable.width);
  return map;
}
