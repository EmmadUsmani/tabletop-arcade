import {
  type PoolBall,
  type PoolShot,
  type PoolVector,
  poolTable,
} from "@tabletop-arcade/shared";
import { type Ref, useEffect, useMemo } from "react";
import { CanvasTexture, type Group, SRGBColorSpace } from "three";
import { resinLights } from "./Club";
import { cuePullback, cueSpinPoint } from "./PoolPointer";
import { poolBallColor } from "./poolBallColors";

const { ballRadius } = poolTable;

// Fixed scene coordinates shared by the key light and the cloth shadows.
export const poolKeyLight = { x: 0.8, y: 3.5, z: 1.35 };
const shadowX = (-poolKeyLight.x * ballRadius) / poolKeyLight.y;
const shadowZ = (-poolKeyLight.z * ballRadius) / poolKeyLight.y;
const shadowAngle = Math.atan2(-shadowZ, shadowX);
const shadowStretch =
  Math.hypot(poolKeyLight.x, poolKeyLight.y, poolKeyLight.z) / poolKeyLight.y;

function shadowMap() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 128;
  const c = canvas.getContext("2d");
  if (!c) return;
  const falloff = c.createRadialGradient(64, 64, 1, 64, 64, 64);
  falloff.addColorStop(0, "#000f");
  falloff.addColorStop(0.39, "#000c");
  falloff.addColorStop(0.7, "#0005");
  falloff.addColorStop(1, "#0000");
  c.fillStyle = falloff;
  c.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}
function ballTexture(number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  const stripe = number > 8;
  const color = poolBallColor(number);
  context.fillStyle = stripe ? "#f8f4de" : color;
  context.fillRect(0, 0, canvas.width, canvas.height);
  if (stripe) {
    context.fillStyle = color;
    context.fillRect(0, 33, canvas.width, 62);
  }
  if (number) {
    for (const x of [0, 128, 256]) {
      context.fillStyle = "#fff6df";
      context.beginPath();
      context.arc(x, 64, 20, 0, 2 * Math.PI);
      context.fill();
      context.fillStyle = "#21211e";
      context.font = "bold 24px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(String(number), x, 64);
      if (number === 6 || number === 9) context.fillRect(x - 6, 75, 12, 1.6);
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
  const shade = useMemo(shadowMap, []);
  useEffect(() => () => shade?.dispose(), [shade]);
  const texture = useMemo(() => ballTexture(number), [number]);
  useEffect(() => () => texture?.dispose(), [texture]);

  return (
    <group ref={groupRef} position={[position.x, 0, -position.y]}>
      <mesh
        rotation={[-Math.PI / 2, 0, shadowAngle]}
        position={[shadowX * 0.68, 0.0014, shadowZ * 0.68]}
        scale={[shadowStretch, 1, 1]}
      >
        <planeGeometry args={[ballRadius * 3.6, ballRadius * 3.6]} />
        <meshBasicMaterial
          color="#03130c"
          transparent
          map={shade}
          opacity={0.97}
          depthWrite={false}
        />
      </mesh>
      <group ref={sphereRef} position={[0, ballRadius, 0]}>
        {/* The cue emblem starts just to the side of the break's strike point. */}
        <mesh rotation={number ? [0.64, 0.28, 0.47] : [0, Math.PI - 0.38, 0]}>
          <sphereGeometry args={[ballRadius, 32, 24]} />
          <meshStandardMaterial
            map={texture}
            color={texture ? "#fff" : poolBallColor(number)}
            onBeforeCompile={resinLights}
            roughness={0.115}
            envMapIntensity={2.4}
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
