import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import { type Group, Vector2 as LathePoint, type Mesh } from "three";
import { seatColors } from "./AirHockeyRink";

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
      <meshStandardMaterial color="#090c1e" roughness={0.55} />
    </mesh>
  );
}

const contour = [
  [0.02, 0.021],
  [0.9, 0.021],
  [0.84, 0.024],
  [0.62, 0.026],
  [0.45, 0.032],
  [0.39, 0.043],
  [0.39, 0.063],
  [0.46, 0.069],
  [0.48, 0.078],
  [0.46, 0.084],
  [0.39, 0.087],
  [0, 0.087],
].map(([r, y]) => new LathePoint((r ?? 0) * malletRadius, y));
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
      <mesh position={[0.004, 0.005, 0.005]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[malletRadius * 1.12, 48]} />
        <meshBasicMaterial
          color="#0c1a35"
          transparent
          opacity={0.44}
          depthWrite={false}
        />
      </mesh>
      <mesh castShadow position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.29} />
      </mesh>
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.81, 0.003, 10, 48]} />
        <meshStandardMaterial color={color} roughness={0.19} />
      </mesh>
      <mesh castShadow>
        <latheGeometry args={[contour, 48]} />
        <meshStandardMaterial color={color} roughness={0.3} />
      </mesh>
      <mesh position={[0, 0.0871, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
