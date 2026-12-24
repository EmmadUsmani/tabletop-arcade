import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { MathUtils, PerspectiveCamera, Quaternion, Vector3 } from "three";

export type StageView = {
  position: readonly [number, number, number];
  target: readonly [number, number, number];
  fov: number;
};

/** The waiting room's slow beauty shot. The table sits beside the panel. */
export function StagedCamera({ position, target, fov }: StageView) {
  const { camera, size } = useThree();
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [begun] = useState(() => performance.now());
  const point = useMemo(() => new Vector3(), []);

  function apply(now: number) {
    if (!(camera instanceof PerspectiveCamera) || !size.width) return;
    const time = still ? 0 : (now - begun) / 1000;
    const settle = still ? 0 : (1 - MathUtils.smootherstep(time, 0, 1.5)) ** 2;
    const sway = Math.sin(time * 0.22) * 0.16 + settle * 0.35;
    const [x, y, z] = position;
    const [tx, ty, tz] = target;
    const dx = x - tx;
    const dz = z - tz;
    const far = 1 + settle * 0.35;
    camera.position.set(
      tx + (dx * Math.cos(sway) + dz * Math.sin(sway)) * far,
      ty + (y - ty) * (1 + settle * 0.3),
      tz + (dz * Math.cos(sway) - dx * Math.sin(sway)) * far,
    );
    camera.up.set(0, 1, 0);
    camera.lookAt(point.set(tx, ty, tz));
    camera.fov = fov;
    const wide = size.width > 900;
    camera.setViewOffset(
      size.width,
      size.height,
      wide ? -size.width * 0.145 : 0,
      wide ? 0 : size.height * 0.2,
      size.width,
      size.height,
    );
    camera.userData.staged = true;
  }

  useLayoutEffect(() => apply(performance.now()));
  useFrame(() => apply(performance.now()));
  return null;
}

/**
 * Carries the camera from wherever it is into the first playing view. Call
 * `blend` after placing the camera each frame. It returns true while flying.
 */
export function useArrival(seconds: number) {
  const { camera } = useThree();
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const progress = useRef(still ? 1 : 0);
  const from = useRef<{
    position: Vector3;
    rotation: Quaternion;
    fov: number;
    x: number;
    y: number;
  }>(undefined);
  const end = useMemo(() => new Vector3(), []);
  const turn = useMemo(() => new Quaternion(), []);
  useEffect(() => {
    camera.userData.staged = false;
  }, [camera]);

  function begin(wide: (camera: PerspectiveCamera) => void) {
    if (from.current || still || !(camera instanceof PerspectiveCamera)) return;
    if (!camera.userData.staged) wide(camera);
    camera.updateMatrixWorld();
    from.current = {
      position: camera.position.clone(),
      rotation: camera.quaternion.clone(),
      fov: camera.fov,
      x: camera.view?.offsetX ?? 0,
      y: camera.view?.offsetY ?? 0,
    };
  }

  function blend(delta: number) {
    const start = from.current;
    if (progress.current >= 1 || !start) return false;
    if (!(camera instanceof PerspectiveCamera)) return false;
    progress.current = Math.min(
      1,
      progress.current + Math.min(delta, 0.04) / seconds,
    );
    const eased = MathUtils.smootherstep(progress.current, 0, 1);
    end.copy(camera.position);
    turn.copy(camera.quaternion);
    camera.position.lerpVectors(start.position, end, eased);
    camera.quaternion.slerpQuaternions(start.rotation, turn, eased);
    camera.fov = MathUtils.lerp(start.fov, camera.fov, eased);
    const { view } = camera;
    if (view)
      camera.setViewOffset(
        view.fullWidth,
        view.fullHeight,
        MathUtils.lerp(start.x, view.offsetX, eased),
        MathUtils.lerp(start.y, view.offsetY, eased),
        view.width,
        view.height,
      );
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return progress.current < 1;
  }

  return { begin, blend };
}
