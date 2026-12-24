import type { RoomGame } from "@tabletop-arcade/shared";
import { MathUtils, Vector3 } from "three";

export const homeTableStations = {
  blackjack: [0, 0, 0],
  pool: [12, 0, 0],
  air_hockey: [6, 0, -10],
} satisfies Record<RoomGame, [number, number, number]>;

const cameraOffsets = {
  blackjack: { position: [0, 7.8, 9.5], target: [0, 0, 0] },
  pool: { position: [-0.08, 5.8, 8.3], target: [-0.08, 0.17, 0] },
  air_hockey: { position: [-0.08, 4.85, 6.85], target: [-0.08, 0.13, 0] },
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
export const homeTableFlightMs = 750;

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
  pose.position.y += 1.6 * Math.sin(Math.PI * eased) ** 2;
}
