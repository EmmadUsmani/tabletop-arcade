import { type AirHockeySeat, airHockeyTable } from "@tabletop-arcade/shared";
import { MathUtils, type PerspectiveCamera } from "three";

const halfWidth = airHockeyTable.width / 2;
const halfLength = airHockeyTable.length / 2;
export const airHockeyRailWidth = 0.028;
export const airHockeyGoalDepth = 0.08;

export function positionAirHockeyCamera(
  camera: PerspectiveCamera,
  seat: AirHockeySeat,
  aspect: number,
  overhead: number,
) {
  const side = seat === 0 ? 1 : -1;
  const portrait = aspect < 1;
  const firstHeight = portrait ? 1.28 : 2.04;
  const firstFocus = portrait ? 0.35 : 0;
  const firstDepth = portrait ? halfLength + 0.68 - firstFocus : 1.42;
  const firstFov = Math.max(
    portrait ? 0.46 : 0.312,
    (portrait ? 0.52 : 0.56) / aspect,
  );
  const overheadFov = 0.38;
  const overheadDistance =
    Math.max(
      halfLength + airHockeyGoalDepth,
      (halfWidth + airHockeyRailWidth) / aspect,
    ) /
      (overheadFov * 0.85) +
    0.05;

  // Lift around the rink while keeping the player's goal at the bottom.
  const pitch = MathUtils.lerp(
    Math.atan2(firstHeight, firstDepth),
    Math.PI / 2,
    overhead,
  );
  const distance = MathUtils.lerp(
    Math.hypot(firstHeight, firstDepth),
    overheadDistance,
    overhead,
  );
  const focus = MathUtils.lerp(firstFocus, 0, overhead);
  const yaw =
    (seat === 0 ? 0 : Math.PI) +
    (portrait ? 0 : (Math.PI / 2) * (1 - overhead));
  camera.position.set(
    distance * Math.cos(pitch) * Math.sin(yaw),
    distance * Math.sin(pitch),
    side * focus + distance * Math.cos(pitch) * Math.cos(yaw),
  );
  camera.rotation.set(-pitch, yaw, 0, "YXZ");
  camera.fov = MathUtils.radToDeg(
    2 * Math.atan(MathUtils.lerp(firstFov, overheadFov, overhead)),
  );
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
