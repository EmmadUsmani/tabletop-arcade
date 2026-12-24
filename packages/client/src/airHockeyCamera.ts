import type { AirHockeySeat } from "@tabletop-arcade/shared";
import type { PerspectiveCamera } from "three";
export const airHockeyRailWidth = 0.028;
export const airHockeyGoalDepth = 0.08;
// Court coordinates run down Z. Reflect the entire camera basis for the second player.
export function positionAirHockeyCamera(
  camera: PerspectiveCamera,
  seat: AirHockeySeat,
  aspect: number,
  t: number,
) {
  const angle = 0.925 + t * (Math.PI / 2 - 0.925);
  const distance = Math.max(2.87, 4.54 / aspect);
  camera.position.set(
    (seat === 0 ? 1 : -1) * Math.cos(angle) * distance,
    Math.sin(angle) * distance,
    0,
  );
  camera.up.set(seat === 0 ? -1 : 1, 0, 0);
  camera.lookAt(0, 0, 0);
  camera.aspect = aspect;
  camera.fov = 39;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
}
