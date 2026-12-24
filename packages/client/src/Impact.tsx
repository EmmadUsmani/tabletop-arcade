import { Billboard } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import {
  type PoolPlayback,
  poolTable,
  samplePoolPlayback,
} from "@tabletop-arcade/shared";
import { useMemo, useRef } from "react";
import type { Group } from "three";
import type { PoolShotTiming } from "./PoolCamera";

// Infer first movement from the replay so a missed shot never flashes.
export function Impact({
  playback,
  ball,
  timing,
}: {
  playback: PoolPlayback;
  ball: number;
  timing: PoolShotTiming;
}) {
  const rays = useRef<Group>(null);
  const contact = useMemo(() => {
    const { frames, durationMs } = playback;
    const start = frames[0]?.[ball];
    if (!start) return;
    const index = frames.findIndex(
      (frame) =>
        frame[ball] &&
        (frame[ball]?.[0] !== start[0] || frame[ball]?.[1] !== start[1]),
    );
    if (index <= 0) return;
    const point = samplePoolPlayback(playback, 0)(ball);
    if (point)
      return {
        point,
        delay: ((index - 0.5) * durationMs) / (frames.length - 1),
      };
  }, [ball, playback]);
  useFrame(() => {
    if (!rays.current || !contact) return;
    const t = (performance.now() - timing.startsAt - contact.delay) / 280;
    rays.current.visible = t >= 0 && t < 1;
    if (!rays.current.visible) return;
    rays.current.scale.setScalar(0.55 + 0.75 * (1 - (1 - t) ** 3));
    for (const ray of rays.current.children)
      ray.scale.set(1 - t, Math.sin(Math.PI * Math.sqrt(t)), 1);
  });
  if (!contact) return null;
  return (
    <Billboard
      position={[contact.point.x, poolTable.ballRadius, -contact.point.y]}
    >
      <group ref={rays} visible={false}>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
          const angle = ((i + 0.5) * Math.PI) / 4;
          return (
            <mesh
              key={i}
              rotation={[0, 0, angle]}
              position={[-Math.sin(angle) * 0.068, Math.cos(angle) * 0.068, 0]}
            >
              <planeGeometry args={[0.006, i % 2 ? 0.026 : 0.041]} />
              <meshBasicMaterial color={i % 2 ? "#ffcb23" : "#fffde9"} />
            </mesh>
          );
        })}
      </group>
    </Billboard>
  );
}
