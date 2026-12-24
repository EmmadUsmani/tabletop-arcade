import { useFrame, useThree } from "@react-three/fiber";
import { type Ref, useImperativeHandle, useMemo, useRef } from "react";
import {
  BoxGeometry,
  Color,
  type InstancedMesh,
  type Mesh,
  type MeshBasicMaterial,
  Object3D,
  Vector3,
} from "three";

export type BurstHandle = {
  /** Throw a handful of small blocks from a point. */
  pop: (
    at: readonly [number, number, number],
    colors: readonly string[],
    options?: {
      count?: number;
      speed?: number;
      spread?: number;
      toward?: readonly [number, number, number];
    },
  ) => void;
  /** Send a flat ring out across the table. */
  ring: (
    at: readonly [number, number, number],
    color: string,
    size: number,
    seconds?: number,
  ) => void;
};

type Bit = {
  at: Vector3;
  velocity: Vector3;
  spin: Vector3;
  age: number;
  life: number;
  size: number;
};

const capacity = 220;
const ringCount = 8;
const block = new BoxGeometry(1, 0.32, 0.62);

/** One instanced pool of confetti blocks and shock rings per scene. */
export function Burst({
  ref,
  unit = 1,
  floor = 0,
}: {
  ref: Ref<BurstHandle>;
  unit?: number;
  floor?: number;
}) {
  const mesh = useRef<InstancedMesh>(null);
  const rings = useRef<(Mesh | null)[]>([]);
  const bits = useRef<Bit[]>([]);
  const next = useRef(0);
  const nextRing = useRef(0);
  const waves = useRef<{ age: number; life: number; size: number }[]>([]);
  const invalidate = useThree(({ invalidate }) => invalidate);
  const dummy = useMemo(() => new Object3D(), []);
  const tint = useMemo(() => new Color(), []);

  useImperativeHandle(
    ref,
    () => ({
      pop(at, colors, options = {}) {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches)
          return;
        const {
          count = 40,
          speed = 1,
          spread = 1,
          toward = [0, 0, 0],
        } = options;
        for (let index = 0; index < count; index++) {
          const slot = next.current++ % capacity;
          const angle = Math.random() * 2 * Math.PI;
          const out = Math.random() * 1.5 * spread * speed * unit;
          bits.current[slot] = {
            at: new Vector3(...at),
            velocity: new Vector3(
              Math.cos(angle) * out + toward[0] * unit,
              (2.2 + Math.random() * 3) * speed * unit + toward[1] * unit,
              Math.sin(angle) * out + toward[2] * unit,
            ),
            spin: new Vector3(
              Math.random() * 14 - 7,
              Math.random() * 14 - 7,
              Math.random() * 14 - 7,
            ),
            age: 0,
            life: 1 + Math.random() * 0.9,
            size: (0.06 + Math.random() * 0.075) * unit,
          };
          mesh.current?.setColorAt(
            slot,
            tint.set(colors[index % colors.length] ?? "#ffffff"),
          );
        }
        if (mesh.current?.instanceColor)
          mesh.current.instanceColor.needsUpdate = true;
        invalidate();
      },
      ring(at, color, size, seconds = 0.5) {
        const slot = nextRing.current++ % ringCount;
        const ring = rings.current[slot];
        if (!ring) return;
        ring.position.set(...at);
        (ring.material as MeshBasicMaterial).color.set(color);
        waves.current[slot] = { age: 0, life: seconds, size };
        invalidate();
      },
    }),
    [invalidate, tint, unit],
  );

  useFrame((_, delta) => {
    const step = Math.min(delta, 0.04);
    let alive = false;
    const instances = mesh.current;
    if (instances) {
      let highest = 0;
      for (const [slot, bit] of bits.current.entries()) {
        bit.age += step;
        const left = 1 - bit.age / bit.life;
        if (left > 0) {
          alive = true;
          highest = slot + 1;
          bit.velocity.y -= 7.4 * unit * step;
          bit.velocity.multiplyScalar(1 - 1.1 * step);
          bit.at.addScaledVector(bit.velocity, step);
          if (bit.at.y < floor + 0.02 * unit) {
            bit.at.y = floor + 0.02 * unit;
            bit.velocity.set(
              bit.velocity.x * 0.6,
              -bit.velocity.y * 0.32,
              bit.velocity.z * 0.6,
            );
            bit.spin.multiplyScalar(0.5);
          }
        }
        dummy.position.copy(bit.at);
        dummy.rotation.set(
          bit.spin.x * bit.age,
          bit.spin.y * bit.age,
          bit.spin.z * bit.age,
        );
        dummy.scale.setScalar(
          left > 0 ? bit.size * Math.min(1, left * 4) : 0.00001,
        );
        dummy.updateMatrix();
        instances.setMatrixAt(slot, dummy.matrix);
      }
      if (instances.visible || highest)
        instances.instanceMatrix.needsUpdate = true;
      instances.count = highest;
      instances.visible = highest > 0;
    }
    for (const [slot, ring] of rings.current.entries()) {
      const wave = waves.current[slot];
      if (!ring) continue;
      if (!wave || wave.age >= wave.life) {
        ring.visible = false;
        continue;
      }
      alive = true;
      wave.age += step;
      const progress = Math.min(1, wave.age / wave.life);
      const eased = 1 - (1 - progress) ** 3;
      ring.visible = true;
      ring.scale.setScalar(Math.max(0.001, wave.size * eased));
      (ring.material as MeshBasicMaterial).opacity =
        0.9 * (1 - progress) ** 1.4;
    }
    if (alive) invalidate();
  });

  return (
    <>
      <instancedMesh
        ref={mesh}
        args={[block, undefined, capacity]}
        frustumCulled={false}
        visible={false}
        raycast={() => null}
      >
        <meshStandardMaterial roughness={0.5} />
      </instancedMesh>
      {Array.from({ length: ringCount }, (_, slot) => slot).map((slot) => (
        <mesh
          key={slot}
          ref={(ring) => {
            rings.current[slot] = ring;
          }}
          visible={false}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={3}
          raycast={() => null}
        >
          <ringGeometry args={[0.8, 1, 56]} />
          <meshBasicMaterial
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  );
}
