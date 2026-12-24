import {Contact} from "./Club";
import {Vector2 as V} from "three";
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
    <mesh castShadow ref={meshRef} position={[position.x, 0.01, position.y]}>
      <cylinderGeometry args={[puckRadius, puckRadius, 0.014, 40]} />
      <meshStandardMaterial color="#10131e" roughness={0.26} />
      <group position-y={-.007}><Contact size={puckRadius*3.5}/></group>
      {[.63,.84,.96].map(r=><mesh key={r} position-y={.007} rotation-x={-Math.PI/2}><torusGeometry args={[r*puckRadius,.00065,8,64]}/><meshStandardMaterial color={r===.84?"#f9ad30":"#1c2030"}/></mesh>)}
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
<group position-y={.003}><Contact size={malletRadius*3.4}/></group>
      <mesh castShadow receiveShadow>
        <latheGeometry args={[profile,72]}/>
        <meshPhysicalMaterial color={color} roughness={.24} clearcoat={.56} clearcoatRoughness={.16}/>
      </mesh>
      {[.47,.78,.93].map(r=><mesh key={r} rotation-x={-Math.PI/2} position-y={r===.47?.063:.018}><torusGeometry args={[r*malletRadius,.0011,8,64]}/><meshStandardMaterial color={r===.78?"#fff3d2":color}/></mesh>)}
      <mesh position-y={.004}><cylinderGeometry args={[malletRadius,malletRadius,.004,64]}/><meshStandardMaterial color="#14151b"/></mesh>
    </group>
  );
}
const profile=[[0,.004],[.96,.004],[1,.008],[1,.014],[.98,.017],[.93,.018],[.6,.018],[.46,.02],[.37,.025],[.34,.032],[.36,.043],[.48,.05],[.5,.055],[.49,.061],[.44,.064],[.31,.066],[0,.067]].map(([r,y])=>new V(r!*malletRadius,y!));
