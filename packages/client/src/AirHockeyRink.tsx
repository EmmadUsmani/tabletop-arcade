import { RoundedBox } from "@react-three/drei";
import { airHockeyTable } from "@tabletop-arcade/shared";
import { useEffect, useMemo } from "react";
import { CanvasTexture, SRGBColorSpace } from "three";
import {
  airHockeyGoalDepth,
  airHockeyRailWidth as railWidth,
} from "./airHockeyCamera";

const { width, length, goalWidth } = airHockeyTable;
const halfWidth = width / 2;
const halfLength = length / 2;
export const seatColors = ["#fa3615", "#10bada"] as const;

function createIce() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 896;
  const ink = canvas.getContext("2d");
  if (!ink) return;
  const wash = ink.createLinearGradient(0, 0, canvas.width, 0);
  wash.addColorStop(0, "#7b99ab");
  wash.addColorStop(0.22, "#c0d6df");
  wash.addColorStop(0.78, "#c0d6df");
  wash.addColorStop(1, "#7b99ab");
  ink.fillStyle = wash;
  ink.fillRect(0, 0, canvas.width, canvas.height);
  for (const side of [-1, 1]) {
    ink.save();
    ink.translate(256, 448);
    ink.scale(1, side);
    const paint = side === 1 ? "#db4726" : "#037495";
    ink.fillStyle = paint;
    ink.globalAlpha = 0.16;
    ink.beginPath();
    ink.arc(0, 448, 142, Math.PI, Math.PI * 2);
    ink.fill();
    ink.globalAlpha = 0.8;
    for (const x of [-1, 1]) {
      ink.save();
      ink.scale(x, 1);
      ink.fillRect(243, 12, 3, 420);
      ink.fillRect(139, 434, 106, 3);
      for (let i = 0; i < 6; i++) {
        ink.beginPath();
        ink.moveTo(197, 323 + i * 15);
        ink.lineTo(232, 304 + i * 15);
        ink.lineTo(232, 313 + i * 15);
        ink.lineTo(197, 332 + i * 15);
        ink.fill();
      }
      ink.restore();
    }
    ink.restore();
  }
  ink.save();
  ink.translate(256, 448);
  ink.rotate(-Math.PI / 2);
  ink.fillStyle = "#aac2ce";
  ink.beginPath();
  ink.arc(0, 0, 74, 0, 2 * Math.PI);
  ink.fill();
  ink.strokeStyle = "#476879";
  ink.lineWidth = 3;
  ink.setLineDash([3, 5]);
  ink.beginPath();
  ink.arc(0, 0, 90, 0, Math.PI * 2);
  ink.stroke();
  ink.globalAlpha = 0.7;
  ink.fillStyle = "#284559";
  ink.translate(-40, -40);
  ink.scale(2, 2);
  ink.fill(
    new Path2D(
      "M0 9 20 0 40 9 20 18ZM0 15 17 23V40L10 37V27L0 22ZM23 23 40 15V22L30 27V37L23 40Z",
    ),
  );
  ink.restore();
  ink.fillStyle = "#26455688";
  ink.beginPath();
  for (let row = 12; row < canvas.height; row += 12) {
    for (let column = 12; column < canvas.width; column += 12) {
      ink.moveTo(column + 1.05, row);
      ink.arc(column, row, 1.05, 0, 2 * Math.PI);
    }
  }
  ink.fill();
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function Goal({ side }: { side: number }) {
  const color = seatColors[side === 1 ? 0 : 1];
  const endRail = (width - goalWidth) / 2 + railWidth;
  const goalZ = side * (halfLength + airHockeyGoalDepth / 2);
  return (
    <>
      {[-1, 1].map((edge) => (
        <RoundedBox
          key={edge}
          position={[
            (edge * (goalWidth + endRail)) / 2,
            0.013,
            side * (halfLength + railWidth / 2),
          ]}
          args={[endRail, 0.042, railWidth]}
          radius={0.006}
        >
          <meshStandardMaterial color="#232832" metalness={0.33} />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, -0.027, goalZ]}
        args={[goalWidth + 0.048, 0.046, airHockeyGoalDepth]}
        radius={0.009}
      >
        <meshStandardMaterial color="#10121a" roughness={0.7} />
      </RoundedBox>
      <mesh position={[0, -0.003, goalZ]}>
        <boxGeometry args={[goalWidth, 0.002, airHockeyGoalDepth]} />
        <meshStandardMaterial color="#10191e" roughness={0.86} />
      </mesh>
      {[-1, 1].map((edge) => (
        <RoundedBox
          key={edge}
          position={[edge * (goalWidth / 2 + 0.012), 0.019, goalZ]}
          args={[0.024, 0.046, airHockeyGoalDepth]}
          radius={0.006}
        >
          <meshStandardMaterial color="#30536a" metalness={0.3} />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, 0.041, side * (halfLength + airHockeyGoalDepth - 0.014)]}
        args={[goalWidth + 0.048, 0.021, 0.028]}
        radius={0.007}
      >
        <meshStandardMaterial color="#233950" metalness={0.28} />
      </RoundedBox>
      <mesh
        position={[0, 0.052, side * (halfLength + airHockeyGoalDepth - 0.014)]}
      >
        <boxGeometry args={[goalWidth - 0.015, 0.001, 0.01]} />
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh
        position={[0, 0.003, side * halfLength]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry
          args={[
            goalWidth * 0.595,
            goalWidth * 0.61,
            48,
            1,
            side === 1 ? 0 : Math.PI,
            Math.PI,
          ]}
        />
        <meshBasicMaterial color={side === 1 ? "#c68564" : "#4c9fb0"} />
      </mesh>
    </>
  );
}

export function AirHockeyRink({ onDraw }: { onDraw?: () => void }) {
  const ice = useMemo(createIce, []);
  useEffect(() => () => ice?.dispose(), [ice]);
  return (
    <>
      {[-1, 1].map((end) => (
        <RoundedBox
          key={end}
          position={[0, -0.255, end * 0.62]}
          args={[0.91, 0.36, 0.15]}
          radius={0.027}
        >
          <meshStandardMaterial color="#192935" roughness={0.56} />
        </RoundedBox>
      ))}
      <RoundedBox
        position={[0, -0.072, 0]}
        args={[width + 2 * railWidth, 0.117, length + 2 * railWidth]}
        radius={0.018}
      >
        <meshStandardMaterial
          color="#142c45"
          metalness={0.19}
          roughness={0.48}
        />
      </RoundedBox>
      <mesh position={[0, -0.01, 0]}>
        <boxGeometry args={[width, 0.022, length]} />
        <meshStandardMaterial color="#ccdfe8" />
      </mesh>
      <mesh
        position={[0, 0.0012, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        onAfterRender={onDraw}
      >
        <planeGeometry args={[width, length]} />
        <meshStandardMaterial
          color={ice ? "#ffffff" : "#e3eff5"}
          map={ice}
          roughness={0.32}
        />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (width / 4 + 0.083), 0.0025, 0]}>
          <boxGeometry args={[width / 2 - 0.166, 0.001, 0.004]} />
          <meshBasicMaterial color="#45647a" />
        </mesh>
      ))}
      <group position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.16, 0.166, 64]} />
          <meshBasicMaterial color="#6593aa" />
        </mesh>
      </group>
      {[-1, 1].map((side) => (
        <group key={side}>
          <RoundedBox
            position={[side * (halfWidth + railWidth / 2), 0.013, 0]}
            args={[railWidth, 0.042, length + 2 * railWidth]}
            radius={0.007}
          >
            <meshStandardMaterial color="#232832" metalness={0.33} />
          </RoundedBox>
          <mesh position={[side * (halfWidth + 0.012), -0.081, 0]}>
            <boxGeometry args={[0.033, 0.009, length - 0.06]} />
            <meshStandardMaterial color="#597d90" metalness={0.35} />
          </mesh>
          {seatColors.map((color, seat) => (
            <mesh
              key={color}
              position={[
                side * (halfWidth + railWidth / 2),
                0.034,
                (seat === 0 ? 1 : -1) * halfLength * 0.58,
              ]}
            >
              <boxGeometry args={[0.009, 0.002, length * 0.29]} />
              <meshBasicMaterial color={color} />
            </mesh>
          ))}
          {[-0.96, -0.44, 0, 0.44, 0.96].map((z) => (
            <mesh
              key={z}
              position={[side * (halfWidth + railWidth / 2), 0.034, z]}
            >
              <cylinderGeometry args={[0.005, 0.005, 0.002, 12]} />
              <meshStandardMaterial
                color="#e0e4ed"
                metalness={0.8}
                roughness={0.25}
              />
            </mesh>
          ))}
          <Goal side={side} />
        </group>
      ))}
    </>
  );
}
