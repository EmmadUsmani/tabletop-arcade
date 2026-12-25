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
  const firstHeight = portrait ? 1.28 : 1.38;
  const firstFocus = portrait ? 0.35 : 0.21;
  const firstDepth = halfLength + (portrait ? 0.68 : 1.07) - firstFocus;
  const firstFov = Math.max(
    portrait ? 0.46 : 0.405,
    (portrait ? 0.52 : 0.57) / aspect,
  );
  const overheadFov = 0.38;
  const overheadDistance =
    Math.max(
      halfLength + airHockeyGoalDepth,
      (halfWidth + airHockeyRailWidth) / aspect,
    ) /
      (overheadFov * (portrait ? 0.7 : 0.79)) +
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
  camera.position.set(
    0,
    distance * Math.sin(pitch),
    side * (focus + distance * Math.cos(pitch)),
  );
  camera.rotation.set(-pitch, seat === 0 ? 0 : Math.PI, 0, "YXZ");
  camera.fov = MathUtils.radToDeg(
    2 * Math.atan(MathUtils.lerp(firstFov, overheadFov, overhead)),
  );
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
}
