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
  // Reserve the ends for the score bar and controls in the overhead view.
  const overheadFov = 0.38;
  const overheadDistance =
    Math.max(
      halfLength + airHockeyGoalDepth,
      (halfWidth + airHockeyRailWidth) / aspect,
    ) /
      (overheadFov * 0.72) +
    0.05;

  if (!portrait && overhead < 1) {
    const yaw = ((1 - overhead) * Math.PI) / 2 + (seat === 0 ? 0 : Math.PI);
    const tilt = 0.82 + overhead * (Math.PI / 2 - 0.82);
    const radius = MathUtils.lerp(
      Math.max(2.62, 4.12 / aspect),
      overheadDistance,
      overhead,
    );
    camera.position.set(
      Math.sin(yaw) * Math.cos(tilt) * radius,
      Math.sin(tilt) * radius,
      Math.cos(yaw) * Math.cos(tilt) * radius,
    );
    camera.rotation.set(-tilt, yaw, 0, "YXZ");
    camera.fov = MathUtils.radToDeg(
      2 * Math.atan(MathUtils.lerp(0.335, overheadFov, overhead)),
    );
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    return;
  }
  const firstHeight = portrait ? 1.28 : 0.92;
  const firstFocus = 0.35;
  const firstDepth = halfLength + (portrait ? 0.68 : 0.92) - firstFocus;
  const firstFov = Math.max(
    portrait ? 0.46 : 0.35,
    (portrait ? 0.52 : 0.57) / aspect,
  );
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
