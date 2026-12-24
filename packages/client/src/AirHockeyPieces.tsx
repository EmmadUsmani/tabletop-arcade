import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { Vector2 as ProfilePoint } from "three";
import { seatColors } from "./AirHockeyRink";
import { Contact } from "./CarriageLight";

const { malletRadius, puckRadius } = airHockeyTable;
const profile = [
  [0, 0.003],
  [0.93, 0.003],
  [0.99, 0.006],
  [1, 0.012],
  [0.97, 0.019],
  [0.91, 0.021],
  [0.72, 0.022],
  [0.54, 0.024],
  [0.44, 0.028],
  [0.38, 0.035],
  [0.42, 0.05],
  [0.49, 0.055],
  [0.5, 0.059],
  [0.46, 0.063],
  [0.37, 0.065],
  [0, 0.065],
].map(([x = 0, y = 0]) => new ProfilePoint(x * malletRadius, y));

export function AirHockeyPuck({
  position,
  meshRef,
}: {
  position: Vector2;
  meshRef?: Ref<Mesh>;
}) {
  return (
    <mesh ref={meshRef} position={[position.x, 0.01, position.y]}>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#172339" roughness={0.21} />
      <Contact y={-0.006} radius={puckRadius} />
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
      <Contact y={0.0036} radius={malletRadius} />
      <mesh>
        <latheGeometry args={[profile, 64]} />
        <meshStandardMaterial color={color} roughness={0.18} />
      </mesh>
      <mesh position={[0, 0.022, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.84, 0.0009, 8, 64]} />
        <meshStandardMaterial
          color="#fff5bd"
          metalness={0.5}
          roughness={0.24}
        />
      </mesh>
      <mesh position={[0, 0.0652, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
