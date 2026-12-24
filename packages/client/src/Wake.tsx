import { useFrame } from "@react-three/fiber";
import { useRef, useState } from "react";
import type { Mesh, Object3D } from "three";

// Lagged discs follow the sampled object, including rebounds. Ignore teleports.
export function Wake({
  track,
  radius,
  color,
  height,
}: {
  track: () => Object3D | null | undefined;
  radius: number;
  color: string;
  height: number;
}) {
  const discs = useRef<(Mesh | null)[]>([]);
  const [reduce] = useState(() =>
    matchMedia("(prefers-reduced-motion: reduce)"),
  );
  useFrame((_, delta) => {
    const target = track();
    let previous = target;
    for (const disc of discs.current) {
      if (!disc || !previous || !target || !target.visible || reduce.matches) {
        if (disc) disc.visible = false;
        continue;
      }
      const distance = Math.hypot(
        target.position.x - disc.position.x,
        target.position.z - disc.position.z,
      );
      const amount =
        distance > radius * 9 || delta > 0.1 ? 1 : 1 - Math.exp(-delta * 66);
      disc.position.x += (previous.position.x - disc.position.x) * amount;
      disc.position.z += (previous.position.z - disc.position.z) * amount;
      disc.visible = amount !== 1 && distance > radius * 0.14;
      previous = disc;
    }
  });
  return (
    <>
      {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
        <mesh
          key={i}
          ref={(m) => {
            discs.current[i - 1] = m;
          }}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[0, height, 0]}
          visible={false}
        >
          <circleGeometry args={[radius * (1 - 0.082 * i), 24]} />
          <meshBasicMaterial
            transparent
            depthWrite={false}
            opacity={0.48 - 0.046 * i}
            color={color}
          />
        </mesh>
      ))}
    </>
  );
}
