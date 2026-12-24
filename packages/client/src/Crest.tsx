import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import { poolTableShapes } from "./poolTableGeometry";

// The same little winged mark is inked into the cloth, ice and cards.
export function crest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 200, size / 200);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    for (let i = 0; i < 3; i++) {
      const top = -25 + i * 14;
      ctx.beginPath();
      ctx.moveTo(42, top);
      ctx.lineTo(102 - i * 14, top);
      ctx.quadraticCurveTo(97 - i * 14, top + 10, 87 - i * 14, top + 10);
      ctx.lineTo(42 - i, top + 10);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  ctx.beginPath();
  ctx.arc(0, 0, 34, 0, Math.PI * 2);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(s * 12, -4, 3.5, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.ellipse(0, 10, 11, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function ClothPrint({
  length,
  width,
}: {
  length: number;
  width: number;
}) {
  const map = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1536;
    canvas.height = 768;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dye = ctx.createRadialGradient(768, 320, 72, 768, 384, 825);
    dye.addColorStop(0, "#6253cd");
    dye.addColorStop(1, "#292484");
    ctx.fillStyle = dye;
    ctx.fillRect(0, 0, 1536, 768);
    crest(ctx, 768, 384, 430, "#baaaff40");
    ctx.strokeStyle = "#b5aaff45";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(31, 31, 1474, 706, 54);
    ctx.stroke();
    ctx.setLineDash([14, 12]);
    ctx.beginPath();
    ctx.roundRect(41, 41, 1454, 686, 48);
    ctx.stroke();
    const texture = new CanvasTexture(canvas);
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 4;
    texture.repeat.set(1 / length, 1 / width);
    return texture;
  }, [length, width]);
  useEffect(() => () => map?.dispose(), [map]);
  return (
    <mesh position={[0, 0.0002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <shapeGeometry args={[poolTableShapes.cloth, 16]} />
      <meshStandardMaterial map={map} roughness={1} />
    </mesh>
  );
}
