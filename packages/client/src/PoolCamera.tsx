import { useFrame, useThree } from "@react-three/fiber";
import { type PoolVector, poolTable } from "@tabletop-arcade/shared";
import { useLayoutEffect, useMemo, useRef } from "react";
import { MathUtils, PerspectiveCamera, type Quaternion, Vector3 } from "three";
import type { PoolCameraView } from "./poolCameraPreferences";
import type { PoolFollowPose } from "./poolFollow";
import { poolRailWidth } from "./poolTableGeometry";

const { length, width, ballRadius } = poolTable;
const tableCenter = { x: length / 2, y: width / 2 };
const defaultDirection = { x: 1, y: 0 };
const viewFlightMs = 650;

/** Pool has one view of its own: a low pass at the winner. */
type StageView = PoolCameraView | "finale";
export type PoolHudInsets = { top: number; bottom: number };
export type PoolShotTiming = { cameraSettlesAt: number; startsAt: number };
type Viewport = { width: number; height: number };
type CameraFlight = {
  beginsAt: number;
  endsAt: number;
  focus: Vector3;
  distance: number;
  rotation: Quaternion;
  fov: number;
  offset: number;
};

function distanceToEdge(
  from: PoolVector,
  direction: PoolVector,
  inset: number,
) {
  const edgeX = direction.x > 0 ? length - inset : inset;
  const edgeY = direction.y > 0 ? width - inset : inset;
  return Math.min(
    direction.x === 0 ? Infinity : (edgeX - from.x) / direction.x,
    direction.y === 0 ? Infinity : (edgeY - from.y) / direction.y,
  );
}

function setTarget(
  camera: PerspectiveCamera,
  focus: Vector3,
  size: Viewport,
  cue: PoolVector | undefined,
  direction: PoolVector,
  hudInsets: PoolHudInsets | undefined,
  winner: PoolVector | undefined,
) {
  const portrait = size.width < size.height;
  camera.clearViewOffset();
  if (winner) {
    // Look across the table's edge at the champion, table still in frame.
    const dx = tableCenter.x - winner.x;
    const dz = -tableCenter.y - winner.y;
    const reach = Math.hypot(dx, dz) || 1;
    const x = dx / reach;
    const z = dz / reach;
    camera.fov = 40;
    camera.up.set(0, 1, 0);
    camera.position.set(
      winner.x + x * 3.1 - z * 0.7,
      1.05,
      winner.y + z * 3.1 + x * 0.7,
    );
    focus.set(winner.x + x * 0.3, 0.5, winner.y + z * 0.3);
    camera.lookAt(focus);
    camera.setViewOffset(
      size.width,
      size.height,
      0,
      0,
      size.width,
      size.height,
    );
  } else if (cue) {
    const heading = Math.atan2(direction.y, direction.x);
    const x = Math.cos(heading);
    const y = Math.sin(heading);
    camera.fov = portrait ? 54 : 42;
    const behindCue = distanceToEdge(cue, { x: -x, y: -y }, 0);
    camera.position.set(
      cue.x - x * 0.42,
      0.137 + Math.max(0, 0.24 - behindCue) * 0.9,
      -cue.y + y * 0.42,
    );
    camera.up.set(0, 1, 0);
    focus.set(cue.x + x * 0.84, ballRadius, -cue.y - y * 0.84);
    camera.lookAt(focus);
    const offset = portrait
      ? size.height < 760
        ? 0.15
        : 0.12
      : size.height < 480
        ? 0.1
        : 0.035;
    camera.setViewOffset(
      size.width,
      size.height,
      0,
      size.height * offset,
      size.width,
      size.height,
    );
    if (portrait && hudInsets) {
      camera.updateMatrixWorld();
      const grip = new Vector3(
        cue.x - x * 0.15,
        ballRadius,
        -cue.y + y * 0.15,
      ).project(camera);
      const gripY = ((1 - grip.y) * size.height) / 2;
      const lift = Math.max(0, gripY - (size.height - hudInsets.bottom - 16));
      if (lift > 0)
        camera.setViewOffset(
          size.width,
          size.height,
          0,
          size.height * offset + lift,
          size.width,
          size.height,
        );
    }
  } else {
    camera.fov = 42;
    const aspect = size.width / size.height;
    const onScreenWidth = portrait ? width : length;
    const onScreenHeight = portrait ? length : width;
    // Short landscape layouts leave space beside the table for controls.
    const insets = portrait || size.height > 480 ? hudInsets : undefined;
    const defaultHeight = portrait
      ? Math.min(0.62, Math.max(0.42, 1 - 300 / size.height))
      : Math.min(0.73, Math.max(0.38, 1 - 215 / size.height));
    const tableHeight = insets
      ? Math.min(
          portrait ? 0.62 : 0.73,
          Math.max(0.2, 1 - (insets.top + insets.bottom + 24) / size.height),
        )
      : defaultHeight;
    const height =
      Math.max(
        (onScreenWidth + 2 * poolRailWidth) / (aspect * 0.86),
        (onScreenHeight + 2 * poolRailWidth) / tableHeight,
      ) /
      (2 * Math.tan((Math.PI * camera.fov) / 360));
    camera.position.set(tableCenter.x, height, -tableCenter.y);
    camera.up.set(portrait ? 1 : 0, 0, portrait ? 0 : -1);
    focus.set(tableCenter.x, 0, -tableCenter.y);
    camera.lookAt(focus);
    const offset = insets
      ? (insets.bottom - insets.top) / 2
      : size.height * (portrait ? (size.height < 760 ? 0.095 : 0.065) : 0.01);
    camera.setViewOffset(
      size.width,
      size.height,
      0,
      offset,
      size.width,
      size.height,
    );
  }
}

function applyTarget(
  camera: PerspectiveCamera,
  target: PerspectiveCamera,
  size: Viewport,
) {
  camera.position.copy(target.position);
  camera.quaternion.copy(target.quaternion);
  camera.fov = target.fov;
  camera.setViewOffset(
    size.width,
    size.height,
    0,
    target.view?.offsetY ?? 0,
    size.width,
    size.height,
  );
  camera.updateMatrixWorld();
}

function setFollowTarget(
  camera: PerspectiveCamera,
  focus: Vector3,
  { point, direction }: PoolFollowPose,
) {
  const inset = 0.075;
  camera.position.set(
    MathUtils.clamp(point.x - direction.x * 0.5, inset, length - inset),
    0.34,
    -MathUtils.clamp(point.y - direction.y * 0.5, inset, width - inset),
  );
  focus.set(
    MathUtils.clamp(point.x + direction.x * 0.12, 0, length),
    ballRadius,
    -MathUtils.clamp(point.y + direction.y * 0.12, 0, width),
  );
  // Near a rail the camera may look almost straight down. Keep the screen
  // oriented along the heading even when the ball is right below the lens.
  camera.up.set(direction.x * 0.5, 1, -direction.y * 0.5);
  camera.lookAt(focus);
}

function easeFollowPose(
  from: PoolFollowPose,
  to: PoolFollowPose,
  step: number,
) {
  const a = from.direction;
  const b = to.direction;
  const angle = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
  const turn = MathUtils.clamp(
    angle * (1 - Math.exp(-6 * step)),
    -2.5 * step,
    2.5 * step,
  );
  const heading = Math.atan2(a.y, a.x) + turn;
  const weight = 1 - Math.exp(-16 * step);
  return {
    point: {
      x: MathUtils.lerp(from.point.x, to.point.x, weight),
      y: MathUtils.lerp(from.point.y, to.point.y, weight),
    },
    direction: { x: Math.cos(heading), y: Math.sin(heading) },
  };
}

export function PoolCamera({
  view: requestedView,
  winner,
  cue,
  direction = defaultDirection,
  follow,
  hudInsets,
  shotTiming,
  reducedMotion,
}: {
  view: PoolCameraView;
  /** Where the winner stands, in scene x and z. */
  winner?: PoolVector;
  cue?: PoolVector;
  direction?: PoolVector;
  follow?: (elapsedMs: number) => PoolFollowPose | undefined;
  hudInsets?: PoolHudInsets;
  shotTiming?: PoolShotTiming;
  reducedMotion: boolean;
}) {
  const { camera, size, invalidate } = useThree();
  const view: StageView = winner ? "finale" : requestedView;
  const { target, targetFocus, focus, backward } = useMemo(
    () => ({
      target: new PerspectiveCamera(),
      targetFocus: new Vector3(),
      focus: new Vector3(),
      backward: new Vector3(),
    }),
    [],
  );
  const previous = useRef<{
    view: StageView;
    shotTiming?: PoolShotTiming;
    size: Viewport;
    reducedMotion: boolean;
  }>(undefined);
  const flight = useRef<CameraFlight>(undefined);
  const followPose = useRef<PoolFollowPose>(undefined);

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !size.width || !size.height)
      return;

    const now = performance.now();
    const last = previous.current;
    const sameShot = shotTiming && last?.shotTiming === shotTiming;
    // Keep the composition still through the hold and replay even if the HUD
    // changes height. A resized viewport still needs a new projection.
    if (
      sameShot &&
      last.size === size &&
      last.reducedMotion === reducedMotion &&
      (view === "stay" || now >= shotTiming.cameraSettlesAt)
    )
      return;

    const changed = last?.view !== view || last?.shotTiming !== shotTiming;
    previous.current = { view, shotTiming, size, reducedMotion };
    if (view === "stay" && last) {
      // Keep the pose the viewer actually saw, including an interrupted flight.
      if (changed) {
        target.copy(camera, false);
        flight.current = undefined;
      }
      if (last.size !== size) {
        const offset =
          ((target.view?.offsetY ?? 0) /
            (target.view?.fullHeight ?? size.height)) *
          size.height;
        target.setViewOffset(
          size.width,
          size.height,
          0,
          offset,
          size.width,
          size.height,
        );
        applyTarget(camera, target, size);
      }
      invalidate();
      return;
    }

    const tracked = follow?.(
      !reducedMotion && shotTiming ? now - shotTiming.startsAt : 0,
    );
    if (tracked) {
      followPose.current = (sameShot && followPose.current) || tracked;
      const portrait = size.width < size.height;
      target.fov = portrait ? 58 : 48;
      target.setViewOffset(
        size.width,
        size.height,
        0,
        size.height * (portrait ? 0.09 : 0.025),
        size.width,
        size.height,
      );
      setFollowTarget(target, targetFocus, followPose.current);
    } else {
      followPose.current = undefined;
      setTarget(target, targetFocus, size, cue, direction, hudInsets, winner);
    }

    if (!last && !reducedMotion) {
      // Walk up to the table: start wide, then settle into the first view.
      focus.set(length / 2, 0, -width / 2);
      if (!camera.userData.staged) {
        camera.position.set(length / 2 - 3.1, 2.2, -width / 2 + 2.7);
        camera.lookAt(focus);
        camera.fov = 40;
        camera.clearViewOffset();
      }
      camera.userData.staged = false;
      camera.updateMatrixWorld();
    }
    if (reducedMotion) {
      flight.current = undefined;
    } else if (changed) {
      const distance = camera.position.distanceTo(focus);
      backward.set(0, 0, 1).applyQuaternion(camera.quaternion);
      flight.current = {
        beginsAt: now,
        endsAt:
          shotTiming && shotTiming.cameraSettlesAt > now
            ? shotTiming.cameraSettlesAt
            : now + (!last || winner ? 1500 : viewFlightMs),
        focus: camera.position.clone().addScaledVector(backward, -distance),
        distance,
        rotation: camera.quaternion.clone(),
        fov: camera.fov,
        offset: camera.view?.offsetY ?? 0,
      };
    }
    if (
      !flight.current &&
      (view !== "shooter" || !last || reducedMotion || last.size !== size)
    ) {
      focus.copy(targetFocus);
      applyTarget(camera, target, size);
    }
    invalidate();
  }, [
    backward,
    camera,
    cue,
    direction,
    follow,
    focus,
    hudInsets,
    invalidate,
    reducedMotion,
    shotTiming,
    size,
    target,
    targetFocus,
    view,
    winner,
  ]);

  useFrame((_, delta) => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const now = performance.now();
    const moving = flight.current;
    if (!moving) {
      if (reducedMotion) return;
      const step = Math.min(delta, 0.05);
      const elapsed = shotTiming ? now - shotTiming.startsAt : -1;
      const tracked = elapsed >= 0 ? follow?.(elapsed) : undefined;
      if (tracked) {
        followPose.current = easeFollowPose(
          followPose.current ?? tracked,
          tracked,
          step,
        );
        setFollowTarget(target, targetFocus, followPose.current);
      } else if (view !== "shooter") {
        return;
      }
      if (
        camera.position.distanceToSquared(target.position) < 1e-7 &&
        camera.quaternion.angleTo(target.quaternion) < 0.001
      )
        return;
      if (tracked) {
        camera.position.copy(target.position);
        camera.quaternion.copy(target.quaternion);
        focus.copy(targetFocus);
      } else {
        const weight = 1 - Math.exp(-17 * step);
        camera.position.lerp(target.position, weight);
        focus.lerp(targetFocus, weight);
        camera.quaternion.rotateTowards(
          target.quaternion,
          Math.min(
            3.8 * step,
            camera.quaternion.angleTo(target.quaternion) * weight,
          ),
        );
      }
      camera.updateMatrixWorld();
      invalidate();
      return;
    }
    if (now >= moving.endsAt) {
      flight.current = undefined;
      focus.copy(targetFocus);
      applyTarget(camera, target, size);
      return;
    }

    const progress = MathUtils.smoothstep(now, moving.beginsAt, moving.endsAt);
    camera.quaternion.slerpQuaternions(
      moving.rotation,
      target.quaternion,
      progress,
    );
    // Move around the point of interest so the cloth stays in view.
    focus.lerpVectors(moving.focus, targetFocus, progress);
    backward.set(0, 0, 1).applyQuaternion(camera.quaternion);
    const distance = MathUtils.lerp(
      moving.distance,
      target.position.distanceTo(targetFocus),
      progress,
    );
    camera.position.copy(focus).addScaledVector(backward, distance);
    camera.fov = MathUtils.lerp(moving.fov, target.fov, progress);
    camera.setViewOffset(
      size.width,
      size.height,
      0,
      MathUtils.lerp(moving.offset, target.view?.offsetY ?? 0, progress),
      size.width,
      size.height,
    );
    camera.updateMatrixWorld();
    invalidate();
  });

  return null;
}
