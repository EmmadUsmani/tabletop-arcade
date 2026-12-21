export interface Vector2 {
  readonly x: number;
  readonly y: number;
}

export const contactSpeedTolerance = 1e-8;

export function dot(a: Vector2, b: Vector2): number {
  return a.x * b.x + a.y * b.y;
}

// Use the same calculation in Bun and browser engines for replayable steps.
export function magnitude(vector: Vector2): number {
  return Math.sqrt(dot(vector, vector));
}

export function difference(a: Vector2, b: Vector2): Vector2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function along(from: Vector2, vector: Vector2, scale: number): Vector2 {
  return { x: from.x + vector.x * scale, y: from.y + vector.y * scale };
}

/** First time a moving point enters a circle, or Infinity if it misses. */
export function circleContactTime(
  offset: Vector2,
  velocity: Vector2,
  radius: number,
): number {
  const approach = -dot(offset, velocity);
  if (approach <= radius * contactSpeedTolerance) return Infinity;
  const separation = dot(offset, offset) - radius * radius;
  if (separation <= 0) return 0;
  const discriminant =
    approach * approach - dot(velocity, velocity) * separation;
  if (discriminant <= 0) return Infinity;
  return separation / (approach + Math.sqrt(discriminant));
}
