import {
  type PoolBall,
  type PoolShot,
  type PoolVector,
  poolTable,
} from "@tabletop-arcade/shared";
import type { Ref } from "react";
import { CanvasTexture, type Group, SRGBColorSpace } from "three";
import { vinyl } from "./design/Pawn";
import { display, ink } from "./design/palette";
import { SoftShadow } from "./design/World";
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

const ballTextures = new Map<number, CanvasTexture | undefined>();

function drawBall(number: number) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const pen = canvas.getContext("2d");
  if (!pen) return undefined;
  const stripe = number > 8;
  const color = poolBallColor(number);
  pen.fillStyle = stripe ? "#fffaf2" : color;
  pen.fillRect(0, 0, 512, 256);
  if (stripe) {
    pen.fillStyle = color;
    pen.fillRect(0, 64, 512, 128);
  }
  if (number) {
    for (const x of [0, 128, 256, 384, 512]) {
      pen.fillStyle = "#fffaf2";
      pen.beginPath();
      pen.arc(x, 128, 43, 0, 2 * Math.PI);
      pen.fill();
      pen.fillStyle = ink;
      pen.font = `${number > 9 ? 50 : 62}px ${display}`;
      pen.textAlign = "center";
      pen.textBaseline = "middle";
      pen.fillText(String(number), x, 132);
    }
  } else {
    // The one quiet mark on the cue ball: the house pawn, a shade darker.
    pen.fillStyle = "#dccfc6";
    pen.beginPath();
    pen.arc(256, 116, 8, 0, 2 * Math.PI);
    pen.fill();
    pen.beginPath();
    pen.moveTo(252, 121);
    pen.quadraticCurveTo(251, 134, 242, 141);
    pen.lineTo(270, 141);
    pen.quadraticCurveTo(261, 134, 260, 121);
    pen.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function ballTexture(number: number) {
  if (!ballTextures.has(number)) ballTextures.set(number, drawBall(number));
  return ballTextures.get(number);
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
  const texture = ballTexture(number);

  return (
    <group ref={groupRef} position={[position.x, 0, -position.y]}>
      {/* A cast shadow along the fixed key light, and a tight contact shade. */}
      <SoftShadow
        position={[shadowX * 1.5, 0.0016, shadowZ * 1.5]}
        rotation={shadowAngle}
        size={[ballRadius * 3.1 * shadowStretch, ballRadius * 2.7]}
        color="#04443e"
        opacity={0.55}
      />
      <SoftShadow
        position={[0, 0.0022, 0]}
        size={[ballRadius * 1.7, ballRadius * 1.7]}
        color="#022d2c"
        opacity={0.75}
      />
      <group ref={sphereRef} position={[0, ballRadius, 0]}>
        {/* The cue emblem starts just to the side of the break's strike point. */}
        <mesh rotation={number ? [0.64, 0.28, 0.47] : [0, Math.PI - 0.38, 0]}>
          <sphereGeometry args={[ballRadius, 40, 28]} />
          <meshStandardMaterial
            map={texture}
            color={texture ? "#fff" : poolBallColor(number)}
            emissive={number ? "#000000" : "#ffffff"}
            emissiveIntensity={0.12}
            roughness={0.13}
            envMapIntensity={1.15}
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
          <meshBasicMaterial color="#ff3d2b" toneMapped={false} />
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
        {(
          [
            // [center, length, tip radius, butt radius, material]
            [-0.275, 0.53, 0.0056, 0.0092, vinyl("#ffdca3", 0.3)],
            [-0.003, 0.016, 0.0057, 0.0057, vinyl("#ffffff", 0.35)],
            [0.0075, 0.005, 0.0052, 0.0056, vinyl("#2f95ff", 0.9)],
            [-0.549, 0.018, 0.0096, 0.0098, vinyl("#ffffff", 0.3)],
            [-0.633, 0.15, 0.0101, 0.0124, vinyl("#ff5d47", 0.3)],
            [-0.716, 0.016, 0.0126, 0.0128, vinyl("#ffffff", 0.3)],
            [-0.794, 0.14, 0.013, 0.0152, vinyl("#1f1140", 0.35)],
            [-0.868, 0.01, 0.0154, 0.0142, vinyl("#ffffff", 0.5)],
          ] as const
        ).map(([x, size, front, back, material]) => (
          <mesh
            key={x}
            position={[x, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            material={material}
          >
            <cylinderGeometry args={[front, back, size, 28]} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
