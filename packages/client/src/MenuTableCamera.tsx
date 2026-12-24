import { useFrame, useThree } from "@react-three/fiber";
import { useLayoutEffect, useRef, useState } from "react";
import { MathUtils, PerspectiveCamera } from "three";

export function MenuTableCamera({ aside = false }: { aside?: boolean }) {
  const {
    camera,
    invalidate,
    size: { width, height },
  } = useThree();
  const [still] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const slide = useRef(aside ? 1 : 0);

  function frame() {
    if (!(camera instanceof PerspectiveCamera) || !width || !height) return;
    if (width <= 760) {
      const halfWidth = MathUtils.degToRad(19);
      const fit = 2 * Math.atan(Math.tan(halfWidth) / (width / height));
      camera.fov = Math.max(31, MathUtils.radToDeg(fit));
      camera.setViewOffset(width, height, 0, height * 0.15, width, height);
    } else {
      // The lower fifth belongs to the picker and the play buttons. An open
      // panel takes the left third, and the table slides out from under it.
      const fit = 2 * Math.atan(0.444 / (width / height));
      camera.fov =
        Math.max(31, MathUtils.radToDeg(fit)) * (1 + 0.27 * slide.current);
      camera.setViewOffset(
        width,
        height,
        -width * 0.15 * slide.current,
        height * MathUtils.lerp(0.035, 0, slide.current),
        width,
        height,
      );
    }
    camera.updateProjectionMatrix();
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: frame reads the current size and slide.
  useLayoutEffect(() => {
    if (still) slide.current = aside ? 1 : 0;
    frame();
    invalidate();
  }, [aside, camera, height, invalidate, still, width]);

  useFrame((_, delta) => {
    const goal = aside ? 1 : 0;
    if (slide.current === goal) return;
    slide.current = MathUtils.damp(
      slide.current,
      goal,
      6,
      Math.min(delta, 0.05),
    );
    if (Math.abs(slide.current - goal) < 0.001) slide.current = goal;
    frame();
    invalidate();
  });

  return null;
}
