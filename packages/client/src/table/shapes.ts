import {
  BufferGeometry,
  Float32BufferAttribute,
  Shape,
  ShapeGeometry,
  Vector2,
} from "three";

export type Path = {
  points: Vector2[];
  normals: Vector2[];
  lengths: number[];
  closed: boolean;
};

/** A rounded rectangle walked once around, with outward normals. */
export function roundedPath(
  width: number,
  depth: number,
  radius: number,
  step = 0.03,
): Path {
  const points: Vector2[] = [];
  const normals: Vector2[] = [];
  const hx = width / 2 - radius;
  const hz = depth / 2 - radius;
  const arc = Math.max(8, Math.ceil((Math.PI * radius) / 2 / step));
  const corners: [number, number, number][] = [
    [hx, hz, 0],
    [-hx, hz, Math.PI / 2],
    [-hx, -hz, Math.PI],
    [hx, -hz, Math.PI * 1.5],
  ];
  for (const [index, [cx, cz, from]] of corners.entries()) {
    for (let i = 0; i <= arc; i++) {
      const a = from + ((Math.PI / 2) * i) / arc;
      points.push(
        new Vector2(cx + Math.cos(a) * radius, cz + Math.sin(a) * radius),
      );
      normals.push(new Vector2(Math.cos(a), Math.sin(a)));
    }
    const next = corners[(index + 1) % 4] as [number, number, number];
    const a = from + Math.PI / 2;
    const start = points[points.length - 1] as Vector2;
    const end = new Vector2(
      next[0] + Math.cos(next[2]) * radius,
      next[1] + Math.sin(next[2]) * radius,
    );
    const count = Math.floor(start.distanceTo(end) / 0.12);
    for (let i = 1; i < count; i++) {
      points.push(start.clone().lerp(end, i / count));
      normals.push(new Vector2(Math.cos(a), Math.sin(a)));
    }
  }
  return finish(points, normals, true);
}

export function finish(
  points: Vector2[],
  normals: Vector2[],
  closed: boolean,
): Path {
  const lengths = [0];
  const count = closed ? points.length : points.length - 1;
  for (let i = 0; i < count; i++)
    lengths.push(
      (lengths[i] as number) +
        (points[i] as Vector2).distanceTo(
          points[(i + 1) % points.length] as Vector2,
        ),
    );
  return { points, normals, lengths, closed };
}

/**
 * Sweeps a profile along a path. Profile points are (outward, up) in metres,
 * listed from the inside over the top to the outside. Smooth unless `hard`.
 */
export function sweep(
  path: Path,
  profile: readonly [number, number][],
  hard = false,
): BufferGeometry {
  const rows: { p: [number, number]; n: [number, number]; v: number }[] = [];
  let v = 0;
  const normalOf = (
    a: readonly [number, number],
    b: readonly [number, number],
  ): [number, number] => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  };
  for (let i = 0; i < profile.length; i++) {
    const here = profile[i] as [number, number];
    const before = profile[i - 1];
    const after = profile[i + 1];
    if (before) v += Math.hypot(here[0] - before[0], here[1] - before[1]);
    if (hard && before && after) {
      rows.push(
        { p: here, n: normalOf(before, here), v },
        { p: here, n: normalOf(here, after), v },
      );
    } else {
      const a = before ? normalOf(before, here) : undefined;
      const b = after ? normalOf(here, after) : undefined;
      const n: [number, number] = [
        (a?.[0] ?? 0) + (b?.[0] ?? 0),
        (a?.[1] ?? 0) + (b?.[1] ?? 0),
      ];
      const l = Math.hypot(...n) || 1;
      rows.push({ p: here, n: [n[0] / l, n[1] / l], v });
    }
  }
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const columns = path.closed ? path.points.length + 1 : path.points.length;
  for (let i = 0; i < columns; i++) {
    const at = path.points[i % path.points.length] as Vector2;
    const out = path.normals[i % path.points.length] as Vector2;
    for (const { p, n, v } of rows) {
      position.push(at.x + out.x * p[0], p[1], at.y + out.y * p[0]);
      normal.push(out.x * n[0], n[1], out.y * n[0]);
      uv.push(path.lengths[i] as number, v);
    }
  }
  const stride = rows.length;
  for (let i = 0; i < columns - 1; i++)
    for (let j = 0; j < stride - 1; j++) {
      const a = i * stride + j;
      const b = a + stride;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(position, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normal, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  return geometry;
}

/** A flat, upward-facing panel inside a path. UVs are in metres. */
export function panel(path: Path, y = 0, inset = 0): BufferGeometry {
  const shape = new Shape(
    path.points.map((p, i) => {
      const n = path.normals[i] as Vector2;
      return new Vector2(p.x - n.x * inset, -(p.y - n.y * inset));
    }),
  );
  const geometry = new ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, y, 0);
  return geometry;
}

export function arcProfile(
  cx: number,
  cy: number,
  r: number,
  from: number,
  to: number,
  steps: number,
): [number, number][] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / steps;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  });
}
