import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { Vector2 as V } from "three";
import { seatColors } from "./AirHockeyRink";
import { Contact } from "./Club";

const { malletRadius, puckRadius } = airHockeyTable;

export function AirHockeyPuck({
  position,
  meshRef,
}: {
  position: Vector2;
  meshRef?: Ref<Mesh>;
}) {
  return (
    <mesh castShadow ref={meshRef} position={[position.x, 0.01, position.y]}>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#10131e" roughness={0.26} />
      <group position-y={-0.007}>
        <Contact size={puckRadius * 3.5} />
      </group>
      {[0.63, 0.84, 0.96].map((r) => (
        <mesh key={r} position-y={0.007} rotation-x={-Math.PI / 2}>
          <torusGeometry args={[r * puckRadius, 0.00065, 8, 64]} />
          <meshStandardMaterial color={r === 0.84 ? "#f9ad30" : "#1c2030"} />
        </mesh>
      ))}
    </mesh>
  );
}

export function AirHockeyMallet({
  position,
  seat,
  groupRef,
}: {
  position: Vector2;
  seat: AirHockeySeat;
  groupRef?: Ref<Group>;
}) {
  const color = seatColors[seat];
  return (
    <group ref={groupRef} position={[position.x, 0, position.y]}>
      <group position-y={0.003}>
        <Contact size={malletRadius * 3.4} />
      </group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[profile, 72]} />
        <meshPhysicalMaterial
          color={color}
          roughness={0.24}
          clearcoat={0.56}
          clearcoatRoughness={0.16}
        />
      </mesh>
      {[0.47, 0.78, 0.93].map((r) => (
        <mesh
          key={r}
          rotation-x={-Math.PI / 2}
          position-y={r === 0.47 ? 0.063 : 0.018}
        >
          <torusGeometry args={[r * malletRadius, 0.0011, 8, 64]} />
          <meshStandardMaterial color={r === 0.78 ? "#fff3d2" : color} />
        </mesh>
      ))}
      <mesh position-y={0.004}>
        <cylinderGeometry args={[malletRadius, malletRadius, 0.004, 64]} />
        <meshStandardMaterial color="#14151b" />
      </mesh>
    </group>
  );
}
const profile = (
  [
    [0, 0.004],
    [0.96, 0.004],
    [1, 0.008],
    [1, 0.014],
    [0.98, 0.017],
    [0.93, 0.018],
    [0.6, 0.018],
    [0.46, 0.02],
    [0.37, 0.025],
    [0.34, 0.032],
    [0.36, 0.043],
    [0.48, 0.05],
    [0.5, 0.055],
    [0.49, 0.061],
    [0.44, 0.064],
    [0.31, 0.066],
    [0, 0.067],
  ] as const
).map(([r, y]) => new V(r * malletRadius, y));
