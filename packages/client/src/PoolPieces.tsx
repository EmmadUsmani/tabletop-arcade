import {
  type PoolBall,
  type PoolShot,
  type PoolVector,
  poolTable,
} from "@tabletop-arcade/shared";
import { type Ref, useEffect, useMemo } from "react";
import { CanvasTexture, type Group, SRGBColorSpace } from "three";
import { Contact } from "./Club";
import { cuePullback, cueSpinPoint } from "./PoolPointer";
import { poolBallColor } from "./poolBallColors";

const { ballRadius } = poolTable;

export const poolKeyLight = { x: 0.8, y: 3.5, z: 1.35 };

function ballTexture(number: number, scale: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256 * scale;
  canvas.height = 128 * scale;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.scale(scale, scale);
  const stripe = number > 8;
  const color = poolBallColor(number);
  context.fillStyle = stripe ? "#f8f4de" : color;
  context.fillRect(0, 0, 256, 128);
  if (stripe) {
    context.fillStyle = color;
    context.fillRect(0, 33, 256, 62);
  }
  if (number) {
    for (const x of [64, 192]) {
      context.fillStyle = "#fff6df";
      context.beginPath();
      context.arc(x, 64, 19, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "#21211e";
      context.font = "bold 27px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(number), x, 66);
    }
  } else {
    context.fillStyle = "#c8bea6";
    context.beginPath();
    context.moveTo(128, 55);
    context.quadraticCurveTo(131, 61, 137, 64);
    context.quadraticCurveTo(131, 67, 128, 73);
    context.quadraticCurveTo(125, 67, 119, 64);
    context.quadraticCurveTo(125, 61, 128, 55);
    context.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function PoolBallModel({
  number,
  position,
  groupRef,
  sphereRef,
}: Pick<PoolBall, "number" | "position"> & {
  groupRef?: Ref<Group>;
  sphereRef?: Ref<Group>;
}) {
  const portrait = !groupRef;
  const texture = useMemo(
    () => ballTexture(number, portrait ? 4 : 2),
    [number, portrait],
  );
  useEffect(() => () => texture?.dispose(), [texture]);

  return (
    <group ref={groupRef} position={[position.x, 0, -position.y]}>
      <group position={[0, 0.0005, 0]}>
        <Contact size={ballRadius * 3.6} />
      </group>
      <group ref={sphereRef} position={[0, ballRadius, 0]}>
        {/* The cue emblem starts just to the side of the break's strike point. */}
        <mesh
          castShadow
          receiveShadow
          rotation={number ? [-0.56, 0.18, -0.21] : [0, Math.PI - 0.38, 0]}
        >
          <sphereGeometry
            args={[ballRadius, portrait ? 64 : 40, portrait ? 48 : 28]}
          />
          <meshPhysicalMaterial
            clearcoat={1}
            clearcoatRoughness={0.1}
            envMapIntensity={1.1}
            map={texture}
            color={texture ? "#fff" : poolBallColor(number)}
            roughness={0.22}
          />
        </mesh>
      </group>
    </group>
  );
}

export function PoolCueModel({
  position,
  shot: { direction, power, tipOffset },
  showSpin,
  shaftRef,
}: {
  position: PoolVector;
  shot: PoolShot;
  showSpin: boolean;
  shaftRef?: Ref<Group>;
}) {
  const pullback = cuePullback(power);
  return (
    <group
      position={[position.x, 0, -position.y]}
      rotation={[0, Math.atan2(direction.y, direction.x), 0]}
    >
      {showSpin && (
        <mesh position={cueSpinPoint(tipOffset)}>
          <sphereGeometry args={[0.0042, 16, 10]} />
          <meshBasicMaterial color="#9a3e35" />
        </mesh>
      )}
      <group
        ref={shaftRef}
        position={[
          -pullback,
          ballRadius * (1 + tipOffset.y * 0.68),
          tipOffset.x * ballRadius * 0.68,
        ]}
      >
        <mesh position={[-0.29, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0055, 0.0105, 0.56, 16]} />
          <meshStandardMaterial color="#cda36d" roughness={0.4} />
        </mesh>
        <mesh position={[-0.003, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.016, 16]} />
          <meshStandardMaterial color="#e4d3af" roughness={0.44} />
        </mesh>
        <mesh position={[0.007, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0057, 0.0057, 0.004, 16]} />
          <meshStandardMaterial color="#7593a1" roughness={0.82} />
        </mesh>
        <mesh position={[-0.705, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry args={[0.0105, 0.015, 0.27, 16]} />
          <meshStandardMaterial color="#50312a" roughness={0.57} />
        </mesh>
      </group>
    </group>
  );
}
