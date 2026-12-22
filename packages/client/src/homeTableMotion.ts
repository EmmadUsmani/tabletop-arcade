export const feltRadius = 3.47;
export const tableScale = { x: 1.48, z: 0.99 };

export const cardWidth = 1.12;
export const cardLength = 1.68;
export const chipRadius = 0.29;

const resistance = 7;
const minSpeed = 0.035;
const maxSpeed = 6;
const insideRail = feltRadius - 0.12;

export type TablePoint = { x: number; z: number };
export const stopped: TablePoint = { x: 0, z: 0 };

export function keepOnFelt(point: TablePoint, radius: number): TablePoint {
  // In normalized ellipse coordinates a piece fits within this much clearance.
  const clearance = insideRail - radius / tableScale.z;
  const distance = Math.hypot(point.x / tableScale.x, point.z / tableScale.z);
  if (distance <= clearance) return point;

  const scale = clearance / distance;
  return { x: point.x * scale, z: point.z * scale };
}

export function dragVelocity(
  previous: TablePoint,
  current: TablePoint,
  seconds: number,
): TablePoint {
  const x = current.x - previous.x;
  const z = current.z - previous.z;
  const duration = Math.max(seconds, Math.hypot(x, z) / maxSpeed, 0.016);
  return { x: x / duration, z: z / duration };
}

export function slideOnFelt(
  point: TablePoint,
  velocity: TablePoint,
  radius: number,
  seconds: number,
) {
  const speed = Math.hypot(velocity.x, velocity.z);
  const timeToRest = Math.max(0, Math.log(speed / minSpeed) / resistance);
  const time = Math.min(seconds, timeToRest);
  const decay = Math.exp(-resistance * time);
  const travel = -Math.expm1(-resistance * time) / resistance;
  const next = {
    x: point.x + velocity.x * travel,
    z: point.z + velocity.z * travel,
  };
  const position = keepOnFelt(next, radius);
  return {
    position,
    velocity:
      position !== next || seconds >= timeToRest
        ? stopped
        : { x: velocity.x * decay, z: velocity.z * decay },
  };
}

export const chipRestHeight = 0.042;
export const chipStackSpacing = 0.082;

type ChipPosition = TablePoint & { y: number };

export function homeChipSupport<T extends ChipPosition>(
  point: TablePoint,
  chips: readonly T[],
): T | undefined {
  let support: T | undefined;
  for (const chip of chips) {
    if (
      (!support || chip.y > support.y) &&
      Math.hypot(chip.x - point.x, chip.z - point.z) < chipRadius * 0.72
    ) {
      support = chip;
    }
  }
  return support;
}

export function homeChipsAbove<T extends ChipPosition>(
  base: ChipPosition,
  chips: readonly T[],
) {
  return chips.filter(
    (chip) =>
      chip.y - base.y > chipStackSpacing / 2 &&
      Math.hypot(chip.x - base.x, chip.z - base.z) < chipRadius * 0.72,
  );
}
