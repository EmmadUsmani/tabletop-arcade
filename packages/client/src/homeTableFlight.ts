import type { RoomGame } from "@tabletop-arcade/shared";
import { MathUtils, Vector3 } from "three";

export const homeTableStations = {
  blackjack: [0, 0, 0],
  pool: [46, 0, 0],
  air_hockey: [23, 0, -40],
} satisfies Record<RoomGame, [number, number, number]>;

const cameraOffsets = {
  blackjack: { position: [0, 9.6, 18.2], target: [0, 0.1, -1.4] },
  pool: { position: [0, 8.9, 16.6], target: [0, 0.1, -1.4] },
  air_hockey: { position: [0, 8.6, 16.2], target: [0, 0.1, -1.4] },
} satisfies Record<
  RoomGame,
  Record<"position" | "target", [number, number, number]>
>;

export function homeTablePose(game: RoomGame) {
  const station = new Vector3(...homeTableStations[game]);
  const offset = cameraOffsets[game];
  return {
    position: new Vector3(...offset.position).add(station),
    target: new Vector3(...offset.target).add(station),
  };
}

export type HomeTablePose = ReturnType<typeof homeTablePose>;
export const homeTableFlightMs = 1050;

export function sampleHomeTableFlight(
  from: HomeTablePose,
  to: HomeTablePose,
  progress: number,
  pose: HomeTablePose,
) {
  const eased = MathUtils.smootherstep(progress, 0, 1);
  pose.position.lerpVectors(from.position, to.position, eased);
  pose.target.lerpVectors(from.target, to.target, eased);
  // Lift gently over the space between tables, with level endpoints.
  pose.position.y += 2.4 * Math.sin(Math.PI * eased) ** 2;
}
