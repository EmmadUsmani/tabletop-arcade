import { poolTable } from "@tabletop-arcade/shared";
import { Path, Shape } from "three";

const { length, width, ballRadius, cushions, pockets } = poolTable;
export const poolRailWidth = 0.145;
const cornerRadius = 0.052;
const railSetback = 0.032;

function tracePerimeter(path: Path, overhang: number) {
  const radius = cornerRadius - (poolRailWidth - overhang);
  const right = length + overhang;
  const bottom = width + overhang;
  path.moveTo(-overhang + radius, -overhang);
  path.absarc(right - radius, -overhang + radius, radius, -Math.PI / 2, 0);
  path.absarc(right - radius, bottom - radius, radius, 0, Math.PI / 2);
  path.absarc(
    -overhang + radius,
    bottom - radius,
    radius,
    Math.PI / 2,
    Math.PI,
  );
  path.absarc(
    -overhang + radius,
    -overhang + radius,
    radius,
    Math.PI,
    1.5 * Math.PI,
  );
  path.closePath();
}

// Follow the pocket centers around the table. The rail curves outside each mouth,
// while the cloth cuts inside it. Both contours stay aligned to the physics.
const pocketMouths = [...pockets]
  .sort(
    (a, b) =>
      Math.atan2(a.center.y - width / 2, a.center.x - length / 2) -
      Math.atan2(b.center.y - width / 2, b.center.x - length / 2),
  )
  .map((pocket, index, ordered) => {
    const { x, y } = pocket.center;
    const previous = ordered.at(index - 1)?.center ?? pocket.center;
    const next = ordered[(index + 1) % ordered.length]?.center ?? pocket.center;
    return {
      ...pocket,
      start: Math.atan2(previous.y - y, previous.x - x),
      end: Math.atan2(next.y - y, next.x - x),
    };
  });

function traceMouths(path: Path, rail: boolean) {
  for (const { center, start, end, captureRadius } of pocketMouths) {
    const radius = rail ? captureRadius + ballRadius + 0.007 : captureRadius;
    const angle = rail ? Math.asin(railSetback / radius) : 0;
    path.absarc(center.x, center.y, radius, start + angle, end - angle, !rail);
  }
  path.closePath();
}

const rail = new Shape();
tracePerimeter(rail, poolRailWidth);
const insideRail = new Path();
traceMouths(insideRail, true);
rail.holes.push(insideRail);

const trim = new Shape();
tracePerimeter(trim, poolRailWidth - 0.009);
const insideTrim = new Path();
tracePerimeter(insideTrim, poolRailWidth - 0.014);
trim.holes.push(insideTrim);

const cabinet = new Shape();
tracePerimeter(cabinet, poolRailWidth - 0.006);
for (const { center, captureRadius } of pockets) {
  const opening = new Path();
  opening.absarc(center.x, center.y, captureRadius, 0, 2 * Math.PI, true);
  cabinet.holes.push(opening);
}

const cloth = new Shape();
traceMouths(cloth, false);

// The solid castings follow the outside of each pocket lip on top of the rail.
export const poolPocketCaps = pocketMouths.map(
  ({ id, center, start, end, captureRadius }) => {
    const cap = new Shape();
    const inner = captureRadius + ballRadius + 0.009;
    const outer = inner + 0.018;
    const inset = Math.asin(railSetback / inner) + 0.065;
    cap.absarc(center.x, center.y, outer, start + inset, end - inset);
    cap.absarc(center.x, center.y, inner, end - inset, start + inset, true);
    cap.closePath();
    return { id, cap };
  },
);

const cushionFaces = cushions.map(({ start, end, inward }) => {
  const alongX = start.y === end.y;
  const dx = alongX ? 0.012 : 0;
  const dy = alongX ? 0 : 0.012;
  const face = new Shape();
  face.moveTo(start.x - inward.x * 0.004, start.y - inward.y * 0.004);
  face.lineTo(end.x - inward.x * 0.004, end.y - inward.y * 0.004);
  face.lineTo(end.x - dx - inward.x * 0.065, end.y - dy - inward.y * 0.065);
  face.lineTo(start.x + dx - inward.x * 0.065, start.y + dy - inward.y * 0.065);
  face.closePath();
  return face;
});

export const poolTableShapes = { cabinet, cloth, rail, trim, cushionFaces };
