import {
  type AirHockeySeat,
  airHockeyTable,
  type Vector2,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import type { Group, Mesh } from "three";
import { seatColors } from "./AirHockeyRink";
import { Pilot } from "./Flight";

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
      <meshStandardMaterial color="#201b4b" roughness={0.38} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.0075, 0]}>
        <ringGeometry args={[puckRadius * 0.6, puckRadius * 0.77, 32]} />
        <meshBasicMaterial color="#ffcd27" />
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
      <mesh position={[0, 0.012, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.96, malletRadius, 0.02, 48]}
        />
        <meshStandardMaterial color={color} roughness={0.46} />
      </mesh>
      <group
        position={[0, 0.055, 0]}
        rotation={[-1.12, Math.PI / 2, 0, "YXZ"]}
        scale={malletRadius * 0.695}
      >
        <Pilot small game={seat === 0 ? "blackjack" : "air_hockey"} />
      </group>
      <mesh position={[0, 0.031, 0]}>
        <cylinderGeometry
          args={[malletRadius * 0.52, malletRadius * 0.42, 0.035, 40]}
        />
        <meshStandardMaterial color={color} roughness={0.42} />
      </mesh>
      <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[malletRadius * 0.33, malletRadius * 0.39, 40]} />
        <meshBasicMaterial color={seat === 0 ? "#a24c38" : "#217383"} />
      </mesh>
    </group>
  );
}
