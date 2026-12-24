import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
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
    <mesh ref={meshRef} position={[position.x, 0.01, position.y]}>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#0c1633" roughness={0.32} />
      <mesh position={[0, 0.0072, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[puckRadius * 0.56, puckRadius * 0.72, 40]} />
        <meshBasicMaterial color="#ffcd34" />
      </mesh>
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
      <mesh position={[0.006, 0.0045, -0.005]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[malletRadius * 1.08, 48]} />
        <meshBasicMaterial
          color="#122358"
          transparent
          opacity={0.22}
          depthWrite={false}
        />
      </mesh>
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.27} />
      </mesh>
      <mesh position={[0, 0.0225, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <torusGeometry args={[malletRadius * 0.79, 0.0035, 8, 48]} />
        <meshStandardMaterial color="#fffdf0" />
      </mesh>
      <mesh position={[0, 0.041, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.05, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.26} />
      </mesh>
      <mesh position={[0, 0.0665, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={"#fff6dc"} />
      </mesh>
    </group>
  );
}
