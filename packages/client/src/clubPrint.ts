// All print art is baked once when a surface mounts.
export function stamp(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  paper: string,
  ink: string,
) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  c.rotate(-0.16);
  c.beginPath();
  for (let i = 0; i < 28; i++) {
    const a = (i * Math.PI) / 14,
      d = i % 2 ? 0.76 : 1;
    c.lineTo(d * Math.cos(a), d * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = paper;
  c.fill();
  c.fillStyle = ink;
  c.strokeStyle = ink;
  c.lineWidth = 0.08;
  c.lineCap = "round";
  for (const dx of [-0.23, 0.23]) {
    c.beginPath();
    c.ellipse(dx, -0.16, 0.083, 0.2, 0, 0, Math.PI * 2);
    c.fill();
  }
  c.beginPath();
  c.arc(0, 0.01, 0.45, 0.43, Math.PI - 0.43);
  c.stroke();
  c.restore();
}

export function grain(c: CanvasRenderingContext2D, amount: number) {
  const { width, height } = c.canvas;
  const pixels = c.getImageData(0, 0, width, height);
  let seed = 11;
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const offset = (seed / 4294967296 - 0.5) * amount;
    for (let j = i; j < i + 3; j++)
      pixels.data[j] = (pixels.data[j] ?? 0) + offset;
  }
  c.putImageData(pixels, 0, 0);
}
