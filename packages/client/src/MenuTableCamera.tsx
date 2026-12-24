import { useThree } from "@react-three/fiber";
import { useLayoutEffect } from "react";
import { MathUtils, PerspectiveCamera } from "three";

export function MenuTableCamera() {
  const {
    camera,
    invalidate,
    size: { width, height },
  } = useThree();

  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    if (width <= 760) {
      const halfWidth = MathUtils.degToRad(28);
      const fit = 2 * Math.atan(Math.tan(halfWidth) / (width / height));
      camera.fov = Math.max(50, MathUtils.radToDeg(fit));
      camera.setViewOffset(width, height, 0, height * 0.15, width, height);
    } else {
      camera.fov = Math.max(
        51,
        MathUtils.radToDeg(2 * Math.atan((0.76 * height) / width)),
      );
      camera.setViewOffset(
        width,
        height,
        -width * 0.155,
        height * 0.055,
        width,
        height,
      );
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, height, invalidate, width]);

  return null;
}
